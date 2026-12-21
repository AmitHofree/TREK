import { ADDON_IDS } from '../../addons';
import { noAccess, permissionDenied } from '../../mcp/tools/_shared';
import {
  errorResult,
  McpController,
  ok,
  ResourceTemplate,
  Tool,
  TOOL_ANNOTATIONS_DELETE,
  TOOL_ANNOTATIONS_NON_IDEMPOTENT,
  TOOL_ANNOTATIONS_READONLY,
  TOOL_ANNOTATIONS_WRITE,
  type McpContext,
} from '../../nest-mcp';
import { addonGate, addonOffResource } from '../addons/addon-gate';
import { AddonsService } from '../addons/addons.service';
import { uriRowId } from '../common/row-id';
import { McpToolGuardsService } from '../mcp-shared/mcp-tool-guards.service';
import { ShoppingService } from './shopping.service';
import {
  idSchema,
  shoppingBatchCreateRequestSchema,
  shoppingCheckedSchema,
  shoppingItemCategorySchema,
  shoppingItemIdListSchema,
  shoppingItemNameSchema,
  shoppingItemNoteSchema,
  shoppingItemQuantitySchema,
  type ShoppingCreateItemRequest,
} from '@trek/shared';

const packingAddonOn = addonGate(ADDON_IDS.PACKING);

@McpController()
export class ShoppingMcp {
  constructor(
    private readonly shopping: ShoppingService,
    readonly addons: AddonsService,
    private readonly guards: McpToolGuardsService,
  ) {}

  @Tool({
    name: 'list_shopping_items',
    description:
      'List shopping list items for a trip, ordered by position. Optionally filter by category or checked status.',
    inputSchema: {
      tripId: idSchema,
      category: shoppingItemCategorySchema
        .optional()
        .describe('Optional category filter (case-insensitive, e.g. "supermarket", "drinks")'),
      checked: shoppingCheckedSchema
        .optional()
        .describe('Optional filter: true for checked items only, false for unchecked only'),
    },
    annotations: TOOL_ANNOTATIONS_READONLY,
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'read' },
  })
  async listShoppingItems(
    { tripId, category, checked }: { tripId: number; category?: string; checked?: boolean },
    ctx: McpContext,
  ) {
    if (!(await this.shopping.verifyTripAccess(tripId, ctx.userId))) return noAccess();
    const allItems = await this.shopping.listItems(tripId);
    const filterCat = category?.trim().toLowerCase();
    const items = allItems.filter((item) => {
      if (filterCat && (item.category || '').toLowerCase() !== filterCat) return false;
      if (checked !== undefined && item.checked !== checked) return false;
      return true;
    });
    const checkedCount = items.filter((i) => i.checked).length;
    return ok({
      items,
      total: items.length,
      checked: checkedCount,
      unchecked: items.length - checkedCount,
    });
  }

  @Tool({
    name: 'create_shopping_item',
    description: 'Add a single item to a trip shopping list with optional quantity, category, and note.',
    inputSchema: {
      tripId: idSchema,
      name: shoppingItemNameSchema.describe('Item name (e.g. "Olive oil", "Sunscreen")'),
      quantity: shoppingItemQuantitySchema.optional().describe('Quantity to buy (integer >= 1, defaults to 1)'),
      category: shoppingItemCategorySchema
        .nullable()
        .optional()
        .describe('Category (presets: supermarket, drinks, drugstore, bakery, souvenirs, other — or custom)'),
      note: shoppingItemNoteSchema.nullable().optional().describe('Optional note (brand, size, store, etc.)'),
    },
    annotations: TOOL_ANNOTATIONS_NON_IDEMPOTENT,
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'write' },
  })
  async createShoppingItem(
    {
      tripId,
      name,
      quantity,
      category,
      note,
    }: {
      tripId: number;
      name: string;
      quantity?: number;
      category?: string | null;
      note?: string | null;
    },
    ctx: McpContext,
  ) {
    if (!(await this.shopping.verifyTripAccess(tripId, ctx.userId))) return noAccess();
    if (!(await this.guards.hasTripPermission('packing_edit', tripId, ctx.userId))) return permissionDenied();
    const item = await this.shopping.createItem(tripId, { name, quantity, category, note });
    this.guards.safeBroadcast(tripId, 'shopping:created', { item });
    return ok({ item });
  }

  @Tool({
    name: 'add_shopping_items',
    description: 'Add multiple items to a trip shopping list in a single batch (1 to 100 items).',
    inputSchema: {
      tripId: idSchema,
      items: shoppingBatchCreateRequestSchema.shape.items.describe('List of shopping items to add'),
    },
    annotations: TOOL_ANNOTATIONS_NON_IDEMPOTENT,
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'write' },
  })
  async addShoppingItems({ tripId, items }: { tripId: number; items: ShoppingCreateItemRequest[] }, ctx: McpContext) {
    if (!(await this.shopping.verifyTripAccess(tripId, ctx.userId))) return noAccess();
    if (!(await this.guards.hasTripPermission('packing_edit', tripId, ctx.userId))) return permissionDenied();
    const created = await this.shopping.createBatch(tripId, items);
    this.guards.safeBroadcast(tripId, 'shopping:batch-created', { items: created });
    return ok({ items: created, count: created.length });
  }

  @Tool({
    name: 'update_shopping_item',
    description:
      'Update an existing shopping list item. Only provided fields change; pass null to clear category or note.',
    inputSchema: {
      tripId: idSchema,
      itemId: idSchema,
      name: shoppingItemNameSchema.optional(),
      quantity: shoppingItemQuantitySchema.optional(),
      category: shoppingItemCategorySchema.nullable().optional().describe('Set to null to clear category'),
      note: shoppingItemNoteSchema.nullable().optional().describe('Set to null to clear note'),
      checked: shoppingCheckedSchema.optional().describe('True to mark bought/checked, false to uncheck'),
      unlinkBudget: shoppingCheckedSchema
        .optional()
        .describe('Set true to unlink this item from its logged Costs expense (keeps the expense in Costs)'),
    },
    annotations: TOOL_ANNOTATIONS_WRITE,
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'write' },
  })
  async updateShoppingItem(
    {
      tripId,
      itemId,
      name,
      quantity,
      category,
      note,
      checked,
      unlinkBudget,
    }: {
      tripId: number;
      itemId: number;
      name?: string;
      quantity?: number;
      category?: string | null;
      note?: string | null;
      checked?: boolean;
      unlinkBudget?: boolean;
    },
    ctx: McpContext,
  ) {
    if (!(await this.shopping.verifyTripAccess(tripId, ctx.userId))) return noAccess();
    if (!(await this.guards.hasTripPermission('packing_edit', tripId, ctx.userId))) return permissionDenied();
    const bodyKeys: string[] = [];
    if (category !== undefined) bodyKeys.push('category');
    if (note !== undefined) bodyKeys.push('note');
    if (unlinkBudget) bodyKeys.push('budget_item_id');
    const item = await this.shopping.updateItem(
      tripId,
      itemId,
      { name, quantity, category, note, checked, ...(unlinkBudget ? { budget_item_id: null } : {}) },
      bodyKeys,
    );
    if (!item) return errorResult('Shopping item not found.');
    this.guards.safeBroadcast(tripId, 'shopping:updated', { item });
    return ok({ item });
  }

  @Tool({
    name: 'toggle_shopping_item',
    description: 'Mark a shopping list item as checked (bought) or unchecked.',
    inputSchema: {
      tripId: idSchema,
      itemId: idSchema,
      checked: shoppingCheckedSchema.describe('True to mark bought, false to uncheck'),
    },
    annotations: TOOL_ANNOTATIONS_WRITE,
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'write' },
  })
  async toggleShoppingItem(
    { tripId, itemId, checked }: { tripId: number; itemId: number; checked: boolean },
    ctx: McpContext,
  ) {
    if (!(await this.shopping.verifyTripAccess(tripId, ctx.userId))) return noAccess();
    if (!(await this.guards.hasTripPermission('packing_edit', tripId, ctx.userId))) return permissionDenied();
    const item = await this.shopping.updateItem(tripId, itemId, { checked }, []);
    if (!item) return errorResult('Shopping item not found.');
    this.guards.safeBroadcast(tripId, 'shopping:updated', { item });
    return ok({ item });
  }

  @Tool({
    name: 'delete_shopping_item',
    description: 'Delete a shopping list item.',
    inputSchema: {
      tripId: idSchema,
      itemId: idSchema,
    },
    annotations: TOOL_ANNOTATIONS_DELETE,
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'write' },
  })
  async deleteShoppingItem({ tripId, itemId }: { tripId: number; itemId: number }, ctx: McpContext) {
    if (!(await this.shopping.verifyTripAccess(tripId, ctx.userId))) return noAccess();
    if (!(await this.guards.hasTripPermission('packing_edit', tripId, ctx.userId))) return permissionDenied();
    const deleted = await this.shopping.deleteItem(tripId, itemId);
    if (!deleted) return errorResult('Shopping item not found.');
    this.guards.safeBroadcast(tripId, 'shopping:deleted', { itemId });
    return ok({ success: true });
  }

  @Tool({
    name: 'clear_checked_shopping_items',
    description: 'Remove all checked (bought) items from a trip shopping list.',
    inputSchema: {
      tripId: idSchema,
    },
    annotations: TOOL_ANNOTATIONS_DELETE,
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'write' },
  })
  async clearCheckedShoppingItems({ tripId }: { tripId: number }, ctx: McpContext) {
    if (!(await this.shopping.verifyTripAccess(tripId, ctx.userId))) return noAccess();
    if (!(await this.guards.hasTripPermission('packing_edit', tripId, ctx.userId))) return permissionDenied();
    const deletedIds = await this.shopping.clearChecked(tripId);
    if (deletedIds.length > 0) {
      this.guards.safeBroadcast(tripId, 'shopping:cleared', { deletedIds });
    }
    return ok({ deleted: deletedIds.length, deletedIds });
  }

  @Tool({
    name: 'reorder_shopping_items',
    description: 'Reorder shopping list items within a trip by providing an ordered list of item IDs.',
    inputSchema: {
      tripId: idSchema,
      orderedIds: shoppingItemIdListSchema.describe('Item IDs in the desired order'),
    },
    annotations: TOOL_ANNOTATIONS_WRITE,
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'write' },
  })
  async reorderShoppingItems({ tripId, orderedIds }: { tripId: number; orderedIds: number[] }, ctx: McpContext) {
    await this.shopping.reorder(tripId, orderedIds, await this.guards.tripWriter(tripId, ctx.userId));
    return ok({ success: true });
  }

  @ResourceTemplate({
    name: 'trip-shopping',
    uriTemplate: 'trek://trips/{tripId}/shopping',
    description: 'Shopping list items for a trip, ordered by position',
    mimeType: 'application/json',
    when: packingAddonOn,
    access: { group: 'shopping', mode: 'read' },
  })
  async tripShoppingResource(uri: URL, { tripId }: { tripId: string | string[] }, ctx: McpContext) {
    const id = uriRowId(tripId);
    if (id === null || !(await this.shopping.verifyTripAccess(id, ctx.userId))) {
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify({ error: 'Trip not found or access denied' }),
          },
        ],
      };
    }
    if (!(await this.addons.isEnabledForTrip(id, ADDON_IDS.PACKING))) return addonOffResource(uri, ADDON_IDS.PACKING);
    const items = await this.shopping.listItems(id);
    return {
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(items, null, 2),
        },
      ],
    };
  }
}
