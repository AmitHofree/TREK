import type { ShoppingItem } from '@trek/shared';
import { describe, expect, it } from 'vitest';
import {
  defaultCostCategoryForItems,
  defaultExpenseNameForItems,
  groupShoppingItems,
  isPresetShoppingCategory,
  shoppingCategories,
  shoppingCategoryLabel,
  shoppingCounts,
} from './shoppingListModel';

function item(overrides: Partial<ShoppingItem> = {}): ShoppingItem {
  return {
    id: 1,
    trip_id: 1,
    name: 'Milk',
    quantity: 1,
    category: 'supermarket',
    note: null,
    checked: false,
    budget_item_id: null,
    sort_order: 0,
    created_at: null,
    updated_at: null,
    ...overrides,
  };
}

describe('shoppingListModel', () => {
  it('counts total, checked, open, and unlinkedChecked items', () => {
    const items = [
      item({ id: 1, checked: false }),
      item({ id: 2, checked: true, budget_item_id: null }),
      item({ id: 3, checked: true, budget_item_id: 99 }),
    ];
    expect(shoppingCounts(items)).toEqual({
      total: 3,
      checked: 2,
      open: 1,
      unlinkedChecked: 1,
    });
  });

  it('orders preset categories first, custom categories alphabetically, and uncategorized last', () => {
    const items = [
      item({ id: 1, name: 'Tent pegs', category: 'Camping' }),
      item({ id: 2, name: 'Loose item', category: null }),
      item({ id: 3, name: 'Water', category: 'drinks' }),
      item({ id: 4, name: 'Bread', category: 'supermarket', checked: true }),
      item({ id: 5, name: 'Apples', category: 'supermarket', checked: false }),
    ];
    expect(shoppingCategories(items)).toEqual(['supermarket', 'drinks', 'Camping']);
    const groups = groupShoppingItems(items, 'all', null);
    expect(groups.map((g) => g.category)).toEqual(['supermarket', 'drinks', 'Camping', null]);
    // Open items sort before checked items within a category
    expect(groups[0].items.map((i) => i.name)).toEqual(['Apples', 'Bread']);
  });

  it('filters by status and category', () => {
    const items = [
      item({ id: 1, category: 'supermarket', checked: false }),
      item({ id: 2, category: 'supermarket', checked: true }),
      item({ id: 3, category: 'drinks', checked: false }),
    ];
    expect(groupShoppingItems(items, 'open', null).flatMap((g) => g.items.map((i) => i.id))).toEqual([1, 3]);
    expect(groupShoppingItems(items, 'done', null).flatMap((g) => g.items.map((i) => i.id))).toEqual([2]);
    expect(groupShoppingItems(items, 'all', 'drinks').flatMap((g) => g.items.map((i) => i.id))).toEqual([3]);
  });

  it('derives sensible expense defaults and category labels', () => {
    expect(defaultCostCategoryForItems([item({ category: 'souvenirs' })])).toBe('shopping');
    expect(defaultCostCategoryForItems([item({ category: 'drugstore' })])).toBe('health');
    expect(defaultCostCategoryForItems([item({ category: 'bakery' })])).toBe('groceries');
    expect(defaultExpenseNameForItems([item({ name: 'Coffee' })])).toBe('Coffee');
    expect(
      defaultExpenseNameForItems([
        item({ id: 1, name: 'Milk' }),
        item({ id: 2, name: 'Eggs' }),
        item({ id: 3, name: 'Butter' }),
      ])
    ).toBe('Milk, Eggs +1');

    expect(isPresetShoppingCategory('supermarket')).toBe(true);
    expect(isPresetShoppingCategory('Camping')).toBe(false);
    const t = (k: string) => `t:${k}`;
    expect(shoppingCategoryLabel(null, t)).toBe('t:shopping.category.uncategorized');
    expect(shoppingCategoryLabel('drinks', t)).toBe('t:shopping.category.drinks');
    expect(shoppingCategoryLabel('Camping', t)).toBe('Camping');
  });
});
