import type {
  ShoppingClearCheckedResponse,
  ShoppingCreateItemRequest,
  ShoppingItem,
  ShoppingToBudgetRequest,
  ShoppingToBudgetResponse,
  ShoppingUpdateItemRequest,
} from '@trek/shared';
import { shoppingApi } from '../api/shopping';
import { offlineDb, replaceTripRows } from '../db/offlineDb';
import { generateUUID, mutationQueue, nextTempId } from '../sync/mutationQueue';
import { isEffectivelyOffline } from '../sync/networkMode';
import type { BudgetItem } from '../types';
import { onlineThenCache } from './withOfflineFallback';

async function localItem(tempId: number, tripId: number, data: ShoppingCreateItemRequest): Promise<ShoppingItem> {
  const rows = await offlineDb.shoppingItems.where('trip_id').equals(tripId).toArray();
  const last = rows.reduce((max, row) => Math.max(max, row.sort_order ?? -1), -1);
  const now = new Date().toISOString();
  return {
    id: tempId,
    trip_id: tripId,
    name: data.name,
    quantity: data.quantity ?? 1,
    category: data.category || null,
    note: data.note || null,
    checked: Boolean(data.checked),
    budget_item_id: null,
    sort_order: last + 1,
    created_at: now,
    updated_at: now,
  };
}

async function enqueueItemWrite(
  tripId: number | string,
  id: number,
  method: 'PUT' | 'DELETE',
  body: unknown
): Promise<void> {
  await mutationQueue.enqueue({
    id: generateUUID(),
    tripId: Number(tripId),
    method,
    url: `/trips/${tripId}/shopping/${id < 0 ? '{id}' : id}`,
    body,
    resource: 'shoppingItems',
    entityId: id,
    ...(id < 0 ? { tempEntityId: id } : {}),
  });
  mutationQueue.sendSoon();
}

function mergeShoppingUpdate(
  tripId: number,
  id: number,
  data: ShoppingUpdateItemRequest,
  before: ShoppingItem | undefined
): ShoppingItem {
  const base: ShoppingItem = before ?? {
    id,
    trip_id: tripId,
    name: '',
    quantity: 1,
    category: null,
    note: null,
    checked: false,
    budget_item_id: null,
    sort_order: 0,
    created_at: null,
    updated_at: null,
  };
  return {
    ...base,
    id,
    trip_id: tripId,
    name: data.name ?? base.name,
    quantity: data.quantity ?? base.quantity,
    category: data.category === undefined ? base.category : data.category,
    note: data.note === undefined ? base.note : data.note,
    checked: data.checked ?? base.checked,
    budget_item_id: data.budget_item_id === undefined ? base.budget_item_id : data.budget_item_id,
    updated_at: new Date().toISOString(),
  };
}

/**
 * Shopping list through the offline core. Reads fall back to the Dexie copy;
 * offline creates/edits/deletes land in Dexie + mutationQueue and replay on
 * reconnect. `toBudget` is online-only because creating a linked split expense
 * requires server-side FX freezing and member validation.
 */
export const shoppingRepo = {
  async list(tripId: number | string): Promise<{ items: ShoppingItem[] }> {
    return onlineThenCache(
      async () => {
        const result = await shoppingApi.list(tripId);
        void replaceTripRows('shoppingItems', Number(tripId), result.items);
        return result;
      },
      async () => ({
        items: await offlineDb.shoppingItems.where('trip_id').equals(Number(tripId)).toArray(),
      })
    );
  },

  async create(tripId: number | string, data: ShoppingCreateItemRequest): Promise<{ item: ShoppingItem }> {
    if (!isEffectivelyOffline()) {
      const result = await shoppingApi.create(tripId, data);
      await offlineDb.shoppingItems.put(result.item);
      return result;
    }
    const tid = Number(tripId);
    const tempId = nextTempId();
    const item = await localItem(tempId, tid, data);
    await offlineDb.transaction('rw', offlineDb.shoppingItems, offlineDb.mutationQueue, async () => {
      await offlineDb.shoppingItems.put(item);
      await mutationQueue.enqueue({
        id: generateUUID(),
        tripId: tid,
        method: 'POST',
        url: `/trips/${tripId}/shopping`,
        body: data,
        resource: 'shoppingItems',
        tempId,
      });
    });
    return { item };
  },

  async update(tripId: number | string, id: number, data: ShoppingUpdateItemRequest): Promise<{ item: ShoppingItem }> {
    if (!(await mutationQueue.mustQueue('shoppingItems', id))) {
      const result = await shoppingApi.update(tripId, id, data);
      await offlineDb.shoppingItems.put(result.item);
      return result;
    }
    const before = await offlineDb.shoppingItems.get(id);
    const item = mergeShoppingUpdate(Number(tripId), id, data, before);
    await offlineDb.shoppingItems.put(item);
    await enqueueItemWrite(tripId, id, 'PUT', data);
    return { item };
  },

  async delete(tripId: number | string, id: number): Promise<void> {
    if (!(await mutationQueue.mustQueue('shoppingItems', id))) {
      await shoppingApi.delete(tripId, id);
      await offlineDb.shoppingItems.delete(id);
      return;
    }
    await offlineDb.shoppingItems.delete(id);
    await enqueueItemWrite(tripId, id, 'DELETE', undefined);
  },

  async clearChecked(tripId: number | string): Promise<ShoppingClearCheckedResponse> {
    const tid = Number(tripId);
    if (!isEffectivelyOffline()) {
      const result = await shoppingApi.clearChecked(tripId);
      if (result.deletedIds.length > 0) {
        await offlineDb.shoppingItems.bulkDelete(result.deletedIds);
      }
      return result;
    }
    const rows = await offlineDb.shoppingItems.where('trip_id').equals(tid).toArray();
    const checkedIds = rows.filter((r) => r.checked).map((r) => r.id);
    await offlineDb.transaction('rw', offlineDb.shoppingItems, offlineDb.mutationQueue, async () => {
      if (checkedIds.length > 0) {
        await offlineDb.shoppingItems.bulkDelete(checkedIds);
      }
      await mutationQueue.enqueue({
        id: generateUUID(),
        tripId: tid,
        method: 'DELETE',
        url: `/trips/${tripId}/shopping/checked`,
        body: undefined,
      });
    });
    return { deleted: checkedIds.length, deletedIds: checkedIds };
  },

  async reorder(tripId: number | string, orderedIds: number[]): Promise<void> {
    if (!isEffectivelyOffline()) {
      await shoppingApi.reorder(tripId, orderedIds);
      return;
    }
    await offlineDb.transaction('rw', offlineDb.shoppingItems, offlineDb.mutationQueue, async () => {
      for (const [index, id] of orderedIds.entries()) {
        await offlineDb.shoppingItems.update(id, { sort_order: index });
      }
      await mutationQueue.enqueue({
        id: generateUUID(),
        tripId: Number(tripId),
        method: 'PUT',
        url: `/trips/${tripId}/shopping/reorder`,
        body: { orderedIds: orderedIds.filter((id) => id > 0) },
      });
    });
  },

  async toBudget(tripId: number | string, data: ShoppingToBudgetRequest): Promise<ShoppingToBudgetResponse> {
    const result = await shoppingApi.toBudget(tripId, data);
    await offlineDb.transaction('rw', offlineDb.budgetItems, offlineDb.shoppingItems, async () => {
      await offlineDb.budgetItems.put(result.budgetItem as BudgetItem);
      await offlineDb.shoppingItems.bulkPut(result.items);
    });
    return result;
  },
};
