import { budgetItemSchema, COST_CATEGORIES } from '../budget/budget.schema';
import { idSchema } from '../common/primitives.schema';

import { z } from 'zod';

/**
 * Shopping list API contract — single source of truth for the
 * /api/trips/:tripId/shopping endpoints (trip shopping checklist with
 * quantities, categories, optional notes, and Costs/Budget linking).
 *
 * Trip-scoped under the Lists (packing) addon: every endpoint verifies trip
 * access (404 "Trip not found"), mutations check 'packing_edit' (403 "No
 * permission"), and the budget-transfer endpoint additionally checks the Costs
 * addon and 'budget_edit'. Booleans cross the wire as real booleans.
 */

export const SHOPPING_PRESET_CATEGORIES = [
  'supermarket',
  'drinks',
  'drugstore',
  'bakery',
  'souvenirs',
  'other',
] as const;
export type ShoppingPresetCategory = (typeof SHOPPING_PRESET_CATEGORIES)[number];

export const shoppingItemNameSchema = z.string().trim().min(1).max(200);
export const shoppingItemQuantitySchema = z.number().int().min(1).max(9999);
export const shoppingItemCategorySchema = z.string().trim().max(100);
export const shoppingItemNoteSchema = z.string().trim().max(500);
export const shoppingCheckedSchema = z.boolean();
export const shoppingCostCategorySchema = z.enum(COST_CATEGORIES);
export const shoppingExpenseDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const shoppingExpensePriceSchema = z.number().positive();
export const shoppingExpenseCurrencySchema = z.string().trim().min(3).max(3);
export const shoppingItemIdListSchema = z.array(idSchema).min(1);
export const shoppingMemberIdListSchema = z.array(idSchema);

export const shoppingCreateItemRequestSchema = z.object({
  name: shoppingItemNameSchema,
  quantity: shoppingItemQuantitySchema.optional(),
  category: shoppingItemCategorySchema.nullable().optional(),
  note: shoppingItemNoteSchema.nullable().optional(),
  checked: shoppingCheckedSchema.optional(),
});
export type ShoppingCreateItemRequest = z.infer<typeof shoppingCreateItemRequestSchema>;

export const shoppingBatchCreateRequestSchema = z.object({
  items: z.array(shoppingCreateItemRequestSchema).min(1).max(100),
});
export type ShoppingBatchCreateRequest = z.infer<typeof shoppingBatchCreateRequestSchema>;

export const shoppingUpdateItemRequestSchema = z.object({
  name: shoppingItemNameSchema.optional(),
  quantity: shoppingItemQuantitySchema.optional(),
  category: shoppingItemCategorySchema.nullable().optional(),
  note: shoppingItemNoteSchema.nullable().optional(),
  checked: shoppingCheckedSchema.optional(),
  budget_item_id: z.null().optional(),
});
export type ShoppingUpdateItemRequest = z.infer<typeof shoppingUpdateItemRequestSchema>;

export const shoppingReorderRequestSchema = z.object({
  orderedIds: shoppingItemIdListSchema,
});
export type ShoppingReorderRequest = z.infer<typeof shoppingReorderRequestSchema>;

export const shoppingToBudgetRequestSchema = z.object({
  item_ids: shoppingItemIdListSchema,
  name: shoppingItemNameSchema.optional(),
  total_price: shoppingExpensePriceSchema,
  currency: shoppingExpenseCurrencySchema.optional(),
  category: shoppingCostCategorySchema.optional(),
  expense_date: shoppingExpenseDateSchema.nullable().optional(),
  payer_id: idSchema.optional(),
  member_ids: shoppingMemberIdListSchema.optional(),
});
export type ShoppingToBudgetRequest = z.infer<typeof shoppingToBudgetRequestSchema>;

// ── Responses ───────────────────────────────────────────────────────────────

export const shoppingItemSchema = z.object({
  id: z.number().int(),
  trip_id: z.number().int(),
  name: z.string(),
  quantity: z.number().int(),
  category: z.string().nullable(),
  note: z.string().nullable(),
  checked: z.boolean(),
  budget_item_id: z.number().int().nullable(),
  sort_order: z.number().int(),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
});
export type ShoppingItem = z.infer<typeof shoppingItemSchema>;

export const shoppingListResponseSchema = z.object({
  items: z.array(shoppingItemSchema),
});
export type ShoppingListResponse = z.infer<typeof shoppingListResponseSchema>;

export const shoppingItemResponseSchema = z.object({
  item: shoppingItemSchema,
});
export type ShoppingItemResponse = z.infer<typeof shoppingItemResponseSchema>;

export const shoppingBatchCreateResponseSchema = z.object({
  items: z.array(shoppingItemSchema),
});
export type ShoppingBatchCreateResponse = z.infer<typeof shoppingBatchCreateResponseSchema>;

export const shoppingClearCheckedResponseSchema = z.object({
  deleted: z.number().int().nonnegative(),
  deletedIds: z.array(z.number().int()),
});
export type ShoppingClearCheckedResponse = z.infer<typeof shoppingClearCheckedResponseSchema>;

export const shoppingToBudgetResponseSchema = z.object({
  budgetItem: budgetItemSchema,
  items: z.array(shoppingItemSchema),
});
export type ShoppingToBudgetResponse = z.infer<typeof shoppingToBudgetResponseSchema>;
