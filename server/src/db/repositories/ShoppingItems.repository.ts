import type { ShoppingItems } from '../entities/ShoppingItems.entity';
import type { DB } from '../kysely/db';
import { presenceSet } from './_shared/presence-set';
import { type AssertRowKeys } from './_shared/rows';
import { TrekRepository } from './_shared/trek-repository';

/** A bare `shopping_items` row — every scalar column, incl. the `persist(false)` FK mirrors. */
export interface ShoppingItemRow {
  id: number;
  trip_id: number;
  name: string;
  quantity: number;
  category: string | null;
  note: string | null;
  checked: number;
  budget_item_id: number | null;
  sort_order: number;
  created_at: string | null;
  updated_at: string | null;
}

const _shoppingItemRowKeys: AssertRowKeys<ShoppingItemRow, ShoppingItems> = true;

type ShoppingItemsKyselyDB = Pick<DB, 'shopping_items'>;

/**
 * `shopping_items` — Kysely throughout, matching `TodoItemsRepository` so
 * `persist(false)` FK mirrors (`trip_id`, `budget_item_id`) are always read
 * and written cleanly on both SQLite and Postgres.
 */
export class ShoppingItemsRepository extends TrekRepository<ShoppingItems> {
  async listForTrip(trip_id: number): Promise<ShoppingItemRow[]> {
    return await this.kysely<ShoppingItemsKyselyDB>()
      .selectFrom('shopping_items')
      .selectAll()
      .where('trip_id', '=', trip_id)
      .orderBy('sort_order', 'asc')
      .orderBy('created_at', 'asc')
      .orderBy('id', 'asc')
      .execute();
  }

  async maxSortOrder(trip_id: number): Promise<number | null> {
    const row = await this.kysely<ShoppingItemsKyselyDB>()
      .selectFrom('shopping_items')
      .select((eb) => eb.fn.max('sort_order').as('max'))
      .where('trip_id', '=', trip_id)
      .executeTakeFirst();
    return row?.max ?? null;
  }

  async insertItem(row: {
    trip_id: number;
    name: string;
    quantity: number;
    category: string | null;
    note: string | null;
    checked: number;
    sort_order: number;
    updated_at: string;
  }): Promise<number> {
    const inserted = await this.kysely<ShoppingItemsKyselyDB>()
      .insertInto('shopping_items')
      .values(row)
      .returning('id')
      .executeTakeFirstOrThrow();
    return inserted.id;
  }

  async findById(id: number): Promise<ShoppingItemRow | undefined> {
    return await this.kysely<ShoppingItemsKyselyDB>()
      .selectFrom('shopping_items')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async findInTrip(id: number, trip_id: number): Promise<ShoppingItemRow | undefined> {
    return await this.kysely<ShoppingItemsKyselyDB>()
      .selectFrom('shopping_items')
      .selectAll()
      .where('id', '=', id)
      .where('trip_id', '=', trip_id)
      .executeTakeFirst();
  }

  async findManyInTrip(ids: number[], trip_id: number): Promise<ShoppingItemRow[]> {
    if (ids.length === 0) return [];
    return await this.kysely<ShoppingItemsKyselyDB>()
      .selectFrom('shopping_items')
      .selectAll()
      .where('trip_id', '=', trip_id)
      .where('id', 'in', ids)
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc')
      .execute();
  }

  async existsInTrip(id: number, trip_id: number): Promise<{ id: number } | undefined> {
    return await this.kysely<ShoppingItemsKyselyDB>()
      .selectFrom('shopping_items')
      .select('id')
      .where('id', '=', id)
      .where('trip_id', '=', trip_id)
      .executeTakeFirst();
  }

  async update(
    id: number,
    write: {
      name?: readonly [present: boolean, value: string];
      quantity?: readonly [present: boolean, value: number];
      category?: readonly [present: boolean, value: string | null];
      note?: readonly [present: boolean, value: string | null];
      checked?: readonly [present: boolean, value: number];
      budget_item_id?: readonly [present: boolean, value: number | null];
      updated_at?: readonly [present: boolean, value: string];
    },
  ): Promise<void> {
    const data = presenceSet<{
      name: string;
      quantity: number;
      category: string | null;
      note: string | null;
      checked: number;
      budget_item_id: number | null;
      updated_at: string;
    }>(write);
    if (Object.keys(data).length === 0) return;
    await this.kysely<ShoppingItemsKyselyDB>().updateTable('shopping_items').set(data).where('id', '=', id).execute();
  }

  async linkToBudgetItem(ids: number[], trip_id: number, budget_item_id: number, updated_at: string): Promise<void> {
    if (ids.length === 0) return;
    await this.kysely<ShoppingItemsKyselyDB>()
      .updateTable('shopping_items')
      .set({ budget_item_id, checked: 1, updated_at })
      .where('trip_id', '=', trip_id)
      .where('id', 'in', ids)
      .execute();
  }

  async deleteById(id: number): Promise<void> {
    await this.kysely<ShoppingItemsKyselyDB>().deleteFrom('shopping_items').where('id', '=', id).execute();
  }

  async deleteCheckedInTrip(trip_id: number): Promise<number[]> {
    const deleted = await this.kysely<ShoppingItemsKyselyDB>()
      .deleteFrom('shopping_items')
      .where('trip_id', '=', trip_id)
      .where('checked', '=', 1)
      .returning('id')
      .execute();
    return deleted.map((r) => r.id);
  }

  async setSortOrder(id: number, trip_id: number, sort_order: number): Promise<void> {
    await this.kysely<ShoppingItemsKyselyDB>()
      .updateTable('shopping_items')
      .set({ sort_order })
      .where('id', '=', id)
      .where('trip_id', '=', trip_id)
      .execute();
  }

  async listAllForTrip(trip_id: number): Promise<ShoppingItemRow[]> {
    return await this.kysely<ShoppingItemsKyselyDB>()
      .selectFrom('shopping_items')
      .selectAll()
      .where('trip_id', '=', trip_id)
      .orderBy('sort_order', 'asc')
      .orderBy('id', 'asc')
      .execute();
  }

  async insertCopy(row: {
    trip_id: number;
    name: string;
    quantity: number;
    category: string | null;
    note: string | null;
    sort_order: number;
  }): Promise<void> {
    await this.kysely<ShoppingItemsKyselyDB>()
      .insertInto('shopping_items')
      .values({ ...row, checked: 0, budget_item_id: null })
      .execute();
  }
}
