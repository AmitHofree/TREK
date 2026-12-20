import {
  SHOPPING_PRESET_CATEGORIES,
  shoppingBatchCreateRequestSchema,
  shoppingCreateItemRequestSchema,
  shoppingItemSchema,
  shoppingReorderRequestSchema,
  shoppingToBudgetRequestSchema,
  shoppingUpdateItemRequestSchema,
} from './shopping.schema';

import { describe, expect, it } from 'vitest';

describe('shopping schemas', () => {
  it('accepts a minimal create payload and trims strings', () => {
    const parsed = shoppingCreateItemRequestSchema.parse({
      name: '  Olive oil  ',
      quantity: 2,
      category: ' supermarket ',
      note: ' extra virgin ',
    });
    expect(parsed).toEqual({
      name: 'Olive oil',
      quantity: 2,
      category: 'supermarket',
      note: 'extra virgin',
    });
  });

  it('rejects blank names and non-integer or non-positive quantities', () => {
    expect(shoppingCreateItemRequestSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(shoppingCreateItemRequestSchema.safeParse({ name: 'Bread', quantity: 0 }).success).toBe(false);
    expect(shoppingCreateItemRequestSchema.safeParse({ name: 'Bread', quantity: 1.5 }).success).toBe(false);
  });

  it('accepts batch create up to 100 items and rejects empty batches', () => {
    expect(shoppingBatchCreateRequestSchema.safeParse({ items: [] }).success).toBe(false);
    const parsed = shoppingBatchCreateRequestSchema.parse({
      items: [{ name: 'Milk' }, { name: 'Eggs', quantity: 12, category: 'supermarket' }],
    });
    expect(parsed.items).toHaveLength(2);
  });

  it('allows clearing nullable fields on update and rejects non-null budget_item_id', () => {
    expect(
      shoppingUpdateItemRequestSchema.parse({
        category: null,
        note: null,
        checked: true,
        budget_item_id: null,
      }),
    ).toEqual({
      category: null,
      note: null,
      checked: true,
      budget_item_id: null,
    });
    expect(shoppingUpdateItemRequestSchema.safeParse({ budget_item_id: 5 }).success).toBe(false);
  });

  it('validates reorder and to-budget requests strictly', () => {
    expect(shoppingReorderRequestSchema.safeParse({ orderedIds: [] }).success).toBe(false);
    expect(shoppingReorderRequestSchema.safeParse({ orderedIds: [3, 1, 2] }).success).toBe(true);

    expect(
      shoppingToBudgetRequestSchema.parse({
        item_ids: [1, 2],
        total_price: 24.5,
        currency: 'EUR',
        category: 'groceries',
        expense_date: '2026-08-12',
        payer_id: 7,
        member_ids: [7, 8],
      }),
    ).toMatchObject({
      item_ids: [1, 2],
      total_price: 24.5,
    });
    expect(shoppingToBudgetRequestSchema.safeParse({ item_ids: [1], total_price: -5 }).success).toBe(false);
    expect(
      shoppingToBudgetRequestSchema.safeParse({ item_ids: [1], total_price: 10, expense_date: '12/08/2026' }).success,
    ).toBe(false);
  });

  it('parses a wire shopping item with real booleans', () => {
    const item = shoppingItemSchema.parse({
      id: 1,
      trip_id: 10,
      name: 'Sunscreen',
      quantity: 1,
      category: SHOPPING_PRESET_CATEGORIES[2],
      note: 'SPF 50',
      checked: false,
      budget_item_id: null,
      sort_order: 0,
      created_at: '2026-08-10 10:00:00',
      updated_at: '2026-08-10 10:00:00',
    });
    expect(item.checked).toBe(false);
  });
});
