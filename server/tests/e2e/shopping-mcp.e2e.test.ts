/**
 * Shopping list end-to-end suite covering both the REST API (/api/trips/:tripId/shopping*)
 * and the full MCP surface (9 tools + trek://trips/{tripId}/shopping resource) through
 * buildApp(), real guards, @ResponseContract, and the real McpRegistryService.
 */
import { buildApp } from '../../src/bootstrap';
import { createLocalMcpServer, McpRegistryService } from '../../src/nest-mcp';
import { AuthService } from '../../src/nest/auth/auth.service';
import { withRequestContext } from '../../src/nest/database/request-context';
import { PermissionsService } from '../../src/nest/permissions/permissions.service';
import { setAddonEnabled, setAppSetting } from '../helpers/factories/settings';
import { addTripMember, makeTrip } from '../helpers/factories/trips';
import { makeUser } from '../helpers/factories/users';
import { MikroORM } from '@mikro-orm/core';
import { Client } from '@modelcontextprotocol/sdk/client/index';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory';
import type { INestApplication } from '@nestjs/common';

import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

let app: INestApplication;
let orm: MikroORM;

async function cookieFor(user: { id: number | bigint; password_version?: number }) {
  const token = await withRequestContext(orm, () => app.get(AuthService).generateToken(user));
  return `trek_session=${token}`;
}

async function withMcpClient<T>(
  userId: number,
  scopes: string[] | null,
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  const server = createLocalMcpServer('TREK shopping e2e');
  const around = (_info: unknown, call: () => unknown): unknown => withRequestContext(orm, call);
  await withRequestContext(orm, () =>
    app.get(McpRegistryService).attach(server, { userId, scopes, isStaticToken: false }, { around }),
  );
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'shopping-e2e', version: '1.0.0' });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  try {
    return await fn(client);
  } finally {
    await client.close();
    await server.close();
  }
}

async function callToolJson(client: Client, name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  const content = Array.isArray(result.content) ? (result.content as Array<{ text?: string }>) : [];
  const text = content[0]?.text ?? '';
  if (result.isError === true) return { ok: false as const, error: text };
  return { ok: true as const, data: JSON.parse(text) as Record<string, unknown> };
}

beforeAll(async () => {
  app = await buildApp();
  orm = app.get(MikroORM);
  await setAddonEnabled(orm, 'packing', true);
  await setAddonEnabled(orm, 'budget', true);
}, 60_000);

afterAll(async () => {
  await app?.close();
});

describe('Shopping list REST API & MCP end-to-end', () => {
  it('SHOP-E2E-001: full REST CRUD, batch create, reorder, clear checked, and Costs transfer', async () => {
    const { user } = await makeUser(orm);
    const { user: member } = await makeUser(orm);
    const trip = await makeTrip(orm, user.id, { title: 'Alps Cabin', currency: 'EUR' });
    await addTripMember(orm, trip.id, member.id, user.id);
    const cookie = await cookieFor(user);
    const http = app.getHttpServer();

    // Initially empty
    const emptyRes = await request(http).get(`/api/trips/${trip.id}/shopping`).set('Cookie', cookie).expect(200);
    expect(emptyRes.body.items).toEqual([]);

    // Create single item
    const createRes = await request(http)
      .post(`/api/trips/${trip.id}/shopping`)
      .set('Cookie', cookie)
      .send({ name: 'Olive oil', quantity: 2, category: 'supermarket', note: 'Extra virgin' })
      .expect(201);
    const first = createRes.body.item;
    expect(first).toMatchObject({
      trip_id: trip.id,
      name: 'Olive oil',
      quantity: 2,
      category: 'supermarket',
      note: 'Extra virgin',
      checked: false,
      budget_item_id: null,
    });

    // Batch create
    const batchRes = await request(http)
      .post(`/api/trips/${trip.id}/shopping/batch`)
      .set('Cookie', cookie)
      .send({
        items: [
          { name: 'Bread', quantity: 1, category: 'bakery' },
          { name: 'Sparkling water', quantity: 6, category: 'drinks' },
        ],
      })
      .expect(201);
    expect(batchRes.body.items).toHaveLength(2);
    const [bread, water] = batchRes.body.items;

    // Update item & clear nullable note
    const updRes = await request(http)
      .put(`/api/trips/${trip.id}/shopping/${first.id}`)
      .set('Cookie', cookie)
      .send({ quantity: 3, note: null, checked: true })
      .expect(200);
    expect(updRes.body.item).toMatchObject({ id: first.id, quantity: 3, note: null, checked: true });

    // Reorder items
    await request(http)
      .put(`/api/trips/${trip.id}/shopping/reorder`)
      .set('Cookie', cookie)
      .send({ orderedIds: [water.id, bread.id, first.id] })
      .expect(200);

    const listedAfterReorder = await request(http)
      .get(`/api/trips/${trip.id}/shopping`)
      .set('Cookie', cookie)
      .expect(200);
    expect(listedAfterReorder.body.items.map((i: { id: number }) => i.id)).toEqual([water.id, bread.id, first.id]);

    // Transfer to Costs/Budget (links items and marks them checked)
    const budgetRes = await request(http)
      .post(`/api/trips/${trip.id}/shopping/to-budget`)
      .set('Cookie', cookie)
      .send({
        item_ids: [first.id, bread.id],
        total_price: 18.5,
        currency: 'EUR',
        expense_date: '2026-08-12',
        payer_id: user.id,
        member_ids: [user.id, member.id],
      })
      .expect(201);
    expect(budgetRes.body.budgetItem).toMatchObject({ total_price: 18.5, category: 'shopping' });
    expect(budgetRes.body.items).toHaveLength(2);
    for (const linked of budgetRes.body.items) {
      expect(linked.checked).toBe(true);
      expect(linked.budget_item_id).toBe(budgetRes.body.budgetItem.id);
    }

    // Bundle includes shoppingItems
    const bundleRes = await request(http).get(`/api/trips/${trip.id}/bundle`).set('Cookie', cookie).expect(200);
    expect(bundleRes.body.shoppingItems).toHaveLength(3);

    // Clear checked removes the 2 checked items, keeps unchecked water
    const clearRes = await request(http)
      .delete(`/api/trips/${trip.id}/shopping/checked`)
      .set('Cookie', cookie)
      .expect(200);
    expect(clearRes.body.deleted).toBe(2);

    // Delete remaining item
    await request(http).delete(`/api/trips/${trip.id}/shopping/${water.id}`).set('Cookie', cookie).expect(200);

    // 404 on unknown item
    await request(http)
      .put(`/api/trips/${trip.id}/shopping/999999`)
      .set('Cookie', cookie)
      .send({ checked: true })
      .expect(404);
    await request(http).delete(`/api/trips/${trip.id}/shopping/999999`).set('Cookie', cookie).expect(404);
  });

  it('SHOP-E2E-002: copies shopping items unchecked and unlinked when a trip is copied', async () => {
    const { user } = await makeUser(orm);
    const trip = await makeTrip(orm, user.id, { title: 'Original' });
    const cookie = await cookieFor(user);
    const http = app.getHttpServer();

    await request(http)
      .post(`/api/trips/${trip.id}/shopping`)
      .set('Cookie', cookie)
      .send({ name: 'Coffee beans', quantity: 2, category: 'supermarket', checked: true })
      .expect(201);

    const copyRes = await request(http)
      .post(`/api/trips/${trip.id}/copy`)
      .set('Cookie', cookie)
      .send({ title: 'Copy' })
      .expect(201);

    const copiedList = await request(http)
      .get(`/api/trips/${copyRes.body.trip.id}/shopping`)
      .set('Cookie', cookie)
      .expect(200);
    expect(copiedList.body.items).toHaveLength(1);
    expect(copiedList.body.items[0]).toMatchObject({
      name: 'Coffee beans',
      quantity: 2,
      category: 'supermarket',
      checked: false,
      budget_item_id: null,
    });
  });

  it('SHOP-E2E-003: full MCP tool & resource workflow including scope gating and expense logging', async () => {
    const { user } = await makeUser(orm);
    const { user: stranger } = await makeUser(orm);
    const trip = await makeTrip(orm, user.id, { title: 'MCP Trip', currency: 'EUR' });

    // Read-only scope only sees list_shopping_items (and not write tools or log_shopping_expense)
    await withMcpClient(user.id, ['shopping:read'], async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name);
      expect(names).toContain('list_shopping_items');
      expect(names).not.toContain('create_shopping_item');
      expect(names).not.toContain('log_shopping_expense');
    });

    // shopping:write without budget:write gets shopping write tools, NOT log_shopping_expense
    await withMcpClient(user.id, ['shopping:write'], async (client) => {
      const names = (await client.listTools()).tools.map((t) => t.name);
      expect(names).toContain('create_shopping_item');
      expect(names).toContain('add_shopping_items');
      expect(names).not.toContain('log_shopping_expense');
    });

    // Full access (null scopes = static token) exercises every tool + resource
    await withMcpClient(user.id, null, async (client) => {
      const created = await callToolJson(client, 'create_shopping_item', {
        tripId: trip.id,
        name: 'Pasta',
        quantity: 2,
        category: 'supermarket',
        note: 'Spaghetti',
      });
      expect(created.ok).toBe(true);
      const pastaId = created.ok ? (created.data.item as { id: number }).id : 0;

      const batch = await callToolJson(client, 'add_shopping_items', {
        tripId: trip.id,
        items: [
          { name: 'Sunscreen', quantity: 1, category: 'drugstore' },
          { name: 'Postcards', quantity: 5, category: 'souvenirs' },
        ],
      });
      expect(batch.ok).toBe(true);
      const batchItems = batch.ok ? (batch.data.items as Array<{ id: number }>) : [];
      const [sunscreen, postcards] = batchItems;

      // Update + toggle
      const updated = await callToolJson(client, 'update_shopping_item', {
        tripId: trip.id,
        itemId: pastaId,
        quantity: 4,
        note: null,
      });
      expect(updated.ok).toBe(true);

      const toggled = await callToolJson(client, 'toggle_shopping_item', {
        tripId: trip.id,
        itemId: pastaId,
        checked: true,
      });
      expect(toggled.ok && (toggled.data.item as { checked: boolean }).checked).toBe(true);

      // Filter list by category and checked
      const filtered = await callToolJson(client, 'list_shopping_items', {
        tripId: trip.id,
        category: 'supermarket',
        checked: true,
      });
      expect(filtered.ok).toBe(true);
      if (filtered.ok) {
        expect(filtered.data.total).toBe(1);
        expect(filtered.data.checked).toBe(1);
        expect(filtered.data.unchecked).toBe(0);
      }

      // Reorder
      const reordered = await callToolJson(client, 'reorder_shopping_items', {
        tripId: trip.id,
        orderedIds: [postcards.id, sunscreen.id, pastaId],
      });
      expect(reordered.ok).toBe(true);

      // Log expense via MCP
      const logged = await callToolJson(client, 'log_shopping_expense', {
        tripId: trip.id,
        item_ids: [sunscreen.id],
        total_price: 12.9,
        currency: 'EUR',
      });
      expect(logged.ok).toBe(true);
      if (logged.ok) {
        expect(logged.data.budgetItem).toMatchObject({ name: 'Sunscreen', category: 'shopping', total_price: 12.9 });
      }

      // Unlink shopping item from logged expense via MCP (keeps expense in Costs)
      const unlinked = await callToolJson(client, 'update_shopping_item', {
        tripId: trip.id,
        itemId: sunscreen.id,
        unlinkBudget: true,
      });
      expect(unlinked.ok && (unlinked.data.item as { budget_item_id: number | null }).budget_item_id).toBeNull();

      // Resource read
      const res = await client.readResource({ uri: `trek://trips/${trip.id}/shopping` });
      const parsed = JSON.parse((res.contents[0] as { text: string }).text) as Array<{ name: string }>;
      expect(parsed.map((i) => i.name)).toEqual(['Postcards', 'Sunscreen', 'Pasta']);

      // Clear checked (pasta + sunscreen)
      const cleared = await callToolJson(client, 'clear_checked_shopping_items', { tripId: trip.id });
      expect(cleared.ok && cleared.data.deleted).toBe(2);

      // Delete remaining
      const del = await callToolJson(client, 'delete_shopping_item', { tripId: trip.id, itemId: postcards.id });
      expect(del.ok).toBe(true);

      // Missing item returns tool error
      const missing = await callToolJson(client, 'delete_shopping_item', { tripId: trip.id, itemId: 999999 });
      expect(missing.ok).toBe(false);
    });

    // Stranger is refused both via tool and resource
    await withMcpClient(stranger.id, null, async (client) => {
      const denied = await callToolJson(client, 'list_shopping_items', { tripId: trip.id });
      expect(denied.ok).toBe(false);
      expect((await callToolJson(client, 'create_shopping_item', { tripId: trip.id, name: 'X' })).ok).toBe(false);
      expect((await callToolJson(client, 'add_shopping_items', { tripId: trip.id, items: [{ name: 'X' }] })).ok).toBe(
        false,
      );
      expect((await callToolJson(client, 'update_shopping_item', { tripId: trip.id, itemId: 1, name: 'Y' })).ok).toBe(
        false,
      );
      expect(
        (await callToolJson(client, 'toggle_shopping_item', { tripId: trip.id, itemId: 1, checked: true })).ok,
      ).toBe(false);
      expect((await callToolJson(client, 'delete_shopping_item', { tripId: trip.id, itemId: 1 })).ok).toBe(false);
      expect((await callToolJson(client, 'clear_checked_shopping_items', { tripId: trip.id })).ok).toBe(false);
      expect(
        (await callToolJson(client, 'log_shopping_expense', { tripId: trip.id, item_ids: [1], total_price: 5 })).ok,
      ).toBe(false);
      const res = await client.readResource({ uri: `trek://trips/${trip.id}/shopping` });
      expect(JSON.parse((res.contents[0] as { text: string }).text)).toMatchObject({
        error: 'Trip not found or access denied',
      });
    });
  });

  it('SHOP-E2E-004: covers edge cases, missing items, viewer permissions, addon-off gates, and expense defaults', async () => {
    const { user } = await makeUser(orm);
    const { user: viewer } = await makeUser(orm);
    const permissions = app.get(PermissionsService);
    const trip = await makeTrip(orm, user.id, { title: 'Edge Case Trip', currency: 'USD' });
    await addTripMember(orm, trip.id, viewer.id, user.id);
    const ownerCookie = await cookieFor(user);
    const viewerCookie = await cookieFor(viewer);
    const http = app.getHttpServer();

    // Clear checked when nothing is checked (REST + MCP)
    const emptyClear = await request(http)
      .delete(`/api/trips/${trip.id}/shopping/checked`)
      .set('Cookie', ownerCookie)
      .expect(200);
    expect(emptyClear.body.deleted).toBe(0);

    // Create 3 souvenir items (triggers souvenirs->shopping category + "+1" preview name)
    const batchRes = await request(http)
      .post(`/api/trips/${trip.id}/shopping/batch`)
      .set('Cookie', ownerCookie)
      .send({
        items: [
          { name: 'Magnet', category: 'souvenirs', checked: true },
          { name: 'Keychain', category: 'souvenirs' },
          { name: 'Tote bag', category: 'souvenirs' },
        ],
      })
      .expect(201);
    const [i1, i2, i3] = batchRes.body.items as Array<{ id: number }>;

    // Transfer 3 souvenir items without explicit name/category/currency/payer/members
    const souvenirRes = await request(http)
      .post(`/api/trips/${trip.id}/shopping/to-budget`)
      .set('Cookie', ownerCookie)
      .send({ item_ids: [i1.id, i2.id, i3.id], total_price: 24 })
      .expect(201);
    expect(souvenirRes.body.budgetItem).toMatchObject({
      name: 'Magnet, Keychain +1',
      category: 'shopping',
      total_price: 24,
    });

    // Missing item in to-budget returns 404
    await request(http)
      .post(`/api/trips/${trip.id}/shopping/to-budget`)
      .set('Cookie', ownerCookie)
      .send({ item_ids: [999999], total_price: 10 })
      .expect(404);

    // Member with budget_edit restricted to trip_owner is refused on to-budget (403)
    await setAppSetting(orm, 'perm_budget_edit', 'trip_owner');
    await permissions.invalidatePermissionsCache();
    try {
      await request(http)
        .post(`/api/trips/${trip.id}/shopping/to-budget`)
        .set('Cookie', viewerCookie)
        .send({ item_ids: [i1.id], total_price: 5 })
        .expect(403);
    } finally {
      await setAppSetting(orm, 'perm_budget_edit', 'trip_member');
      await permissions.invalidatePermissionsCache();
    }

    // Member with packing_edit restricted to trip_owner can read, but cannot write via REST or MCP
    await setAppSetting(orm, 'perm_packing_edit', 'trip_owner');
    await permissions.invalidatePermissionsCache();
    try {
      await request(http).get(`/api/trips/${trip.id}/shopping`).set('Cookie', viewerCookie).expect(200);
      await request(http)
        .post(`/api/trips/${trip.id}/shopping`)
        .set('Cookie', viewerCookie)
        .send({ name: 'Forbidden' })
        .expect(403);

      await withMcpClient(viewer.id, null, async (client) => {
        const list = await callToolJson(client, 'list_shopping_items', { tripId: trip.id });
        expect(list.ok).toBe(true);
        expect((await callToolJson(client, 'create_shopping_item', { tripId: trip.id, name: 'No' })).ok).toBe(false);
        expect(
          (await callToolJson(client, 'add_shopping_items', { tripId: trip.id, items: [{ name: 'No' }] })).ok,
        ).toBe(false);
        expect(
          (await callToolJson(client, 'update_shopping_item', { tripId: trip.id, itemId: i1.id, name: 'No' })).ok,
        ).toBe(false);
        expect(
          (await callToolJson(client, 'toggle_shopping_item', { tripId: trip.id, itemId: i1.id, checked: false })).ok,
        ).toBe(false);
        expect((await callToolJson(client, 'delete_shopping_item', { tripId: trip.id, itemId: i1.id })).ok).toBe(false);
        expect((await callToolJson(client, 'clear_checked_shopping_items', { tripId: trip.id })).ok).toBe(false);
        expect(
          (await callToolJson(client, 'log_shopping_expense', { tripId: trip.id, item_ids: [i1.id], total_price: 5 }))
            .ok,
        ).toBe(false);
      });
    } finally {
      await setAppSetting(orm, 'perm_packing_edit', 'trip_member');
      await permissions.invalidatePermissionsCache();
    }

    // Owner MCP edge cases: missing itemId, category reset, empty clear
    await withMcpClient(user.id, null, async (client) => {
      expect(
        (await callToolJson(client, 'update_shopping_item', { tripId: trip.id, itemId: 999999, name: 'Ghost' })).ok,
      ).toBe(false);
      expect(
        (await callToolJson(client, 'toggle_shopping_item', { tripId: trip.id, itemId: 999999, checked: true })).ok,
      ).toBe(false);
      const resetCat = await callToolJson(client, 'update_shopping_item', {
        tripId: trip.id,
        itemId: i1.id,
        category: null,
        checked: false,
      });
      expect(resetCat.ok && (resetCat.data.item as { category: string | null }).category).toBeNull();
      // Uncheck all then clear checked returns 0
      await callToolJson(client, 'toggle_shopping_item', { tripId: trip.id, itemId: i2.id, checked: false });
      await callToolJson(client, 'toggle_shopping_item', { tripId: trip.id, itemId: i3.id, checked: false });
      const zeroClear = await callToolJson(client, 'clear_checked_shopping_items', { tripId: trip.id });
      expect(zeroClear.ok && zeroClear.data.deleted).toBe(0);
    });

    // Trip-level addon overrides: disabling budget blocks to-budget, disabling packing blocks resource
    await request(http)
      .put(`/api/trips/${trip.id}/addons/budget`)
      .set('Cookie', ownerCookie)
      .send({ enabled: false })
      .expect(200);
    await request(http)
      .post(`/api/trips/${trip.id}/shopping/to-budget`)
      .set('Cookie', ownerCookie)
      .send({ item_ids: [i1.id], total_price: 9 })
      .expect(404);

    await request(http)
      .put(`/api/trips/${trip.id}/addons/packing`)
      .set('Cookie', ownerCookie)
      .send({ enabled: false })
      .expect(200);
    await withMcpClient(user.id, null, async (client) => {
      const res = await client.readResource({ uri: `trek://trips/${trip.id}/shopping` });
      expect(JSON.parse((res.contents[0] as { text: string }).text)).toMatchObject({
        error: expect.stringContaining('addon'),
      });
    });
  });
});
