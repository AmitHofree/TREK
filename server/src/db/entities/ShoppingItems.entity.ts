import { EntityRepositoryType, type Opt, type Ref, defineEntity, p } from '@mikro-orm/core';
import { ShoppingItemsRepository } from '../repositories/ShoppingItems.repository';
import { DbTimestampType } from '../types';
import { BudgetItems } from './BudgetItems.entity';
import { Trips } from './Trips.entity';

export class ShoppingItems {
  [EntityRepositoryType]?: ShoppingItemsRepository;
  id!: number & Opt;
  trip!: Ref<Trips>;
  trip_id!: number;
  name!: string;
  quantity: number & Opt = 1;
  category?: string | null;
  note?: string | null;
  checked: number & Opt = 0;
  budgetItem?: Ref<BudgetItems> | null;
  budget_item_id?: number | null;
  sort_order: number & Opt = 0;
  created_at?: string | null;
  updated_at?: string | null;
}

export const ShoppingItemsSchema = defineEntity({
  class: ShoppingItems,
  repository: () => ShoppingItemsRepository,
  properties: {
    id: p.integer().primary(),
    trip: () => p.manyToOne(Trips).ref().deleteRule('cascade').hidden().index('idx_shopping_items_trip_id'),
    trip_id: p.integer().persist(false).index('idx_shopping_items_trip_id'),
    name: p.text(),
    quantity: p.integer().default(1),
    category: p.text().nullable(),
    note: p.text().nullable(),
    checked: p.integer().default(0),
    budgetItem: () => p.manyToOne(BudgetItems).ref().nullable().hidden().index('idx_shopping_items_budget_item_id'),
    budget_item_id: p.integer().nullable().persist(false).index('idx_shopping_items_budget_item_id'),
    sort_order: p.integer().default(0),
    created_at: p.type(DbTimestampType).nullable().defaultRaw(`CURRENT_TIMESTAMP`),
    updated_at: p.type(DbTimestampType).nullable().defaultRaw(`CURRENT_TIMESTAMP`),
  },
});
