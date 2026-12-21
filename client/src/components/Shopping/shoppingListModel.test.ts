import type { ShoppingItem } from '@trek/shared';
import {
  defaultCostCategoryForItems,
  defaultExpenseNameForItems,
  groupShoppingItems,
  shoppingCategories,
  shoppingCategoryLabel,
  shoppingCounts,
} from './shoppingListModel';

function item(overrides: Partial<ShoppingItem> = {}): ShoppingItem {
  return {
    id: 1,
    trip_id: 10,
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
  it('computes totals, checked, open, and unlinkedChecked counts', () => {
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

  it('orders categories deterministically and places uncategorized last', () => {
    const items = [
      item({ id: 1, category: null, name: 'Tape' }),
      item({ id: 2, category: 'Camping gear', name: 'Gas canister' }),
      item({ id: 3, category: 'supermarket', name: 'Apples', checked: true, sort_order: 0 }),
      item({ id: 4, category: 'supermarket', name: 'Bread', checked: false, sort_order: 1 }),
    ];

    expect(shoppingCategories(items)).toEqual(['supermarket', 'Camping gear']);

    const groups = groupShoppingItems(items, false, null);
    expect(groups.map((g) => g.category)).toEqual(['supermarket', 'Camping gear', null]);
    // Unchecked items sort before checked items inside the same category
    expect(groups[0].items.map((i) => i.name)).toEqual(['Bread', 'Apples']);

    const openOnly = groupShoppingItems(items, true, null);
    expect(openOnly[0].items.map((i) => i.name)).toEqual(['Bread']);

    const catOnly = groupShoppingItems(items, false, 'Camping gear');
    expect(catOnly).toHaveLength(1);
    expect(catOnly[0].items[0].name).toBe('Gas canister');
  });

  it('derives sensible expense defaults for Costs logging', () => {
    expect(defaultCostCategoryForItems([item({ category: 'souvenirs' })])).toBe('shopping');
    expect(defaultCostCategoryForItems([item({ category: 'drugstore' })])).toBe('shopping');
    expect(defaultCostCategoryForItems([item({ category: 'supermarket' }), item({ category: 'drinks' })])).toBe(
      'shopping'
    );

    expect(defaultExpenseNameForItems([item({ name: 'Olive oil' })])).toBe('Olive oil');
    expect(defaultExpenseNameForItems([item({ name: 'A' }), item({ name: 'B' }), item({ name: 'C' })])).toBe('A, B +1');
  });

  it('localizes preset categories and passes custom ones through verbatim', () => {
    const t = (k: string) => `t:${k}`;
    expect(shoppingCategoryLabel(null, t)).toBe('t:shopping.category.uncategorized');
    expect(shoppingCategoryLabel('drinks', t)).toBe('t:shopping.category.drinks');
    expect(shoppingCategoryLabel('Hardware store', t)).toBe('Hardware store');
  });
});
