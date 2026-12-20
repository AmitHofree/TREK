import { ADDON_IDS } from '../../addons';
import { canWrite } from '../../mcp/scopes';
import { noAccess, permissionDenied } from '../../mcp/tools/_shared';
import { McpController, ok, Tool, TOOL_ANNOTATIONS_NON_IDEMPOTENT, type McpContext } from '../../nest-mcp';
import { allAddonsGate } from '../addons/addon-gate';
import { AddonsService } from '../addons/addons.service';
import { McpToolGuardsService } from '../mcp-shared/mcp-tool-guards.service';
import { ShoppingService } from '../shopping/shopping.service';
import { ShoppingBudgetService } from './shopping-budget.service';
import {
  idSchema,
  shoppingCostCategorySchema,
  shoppingExpenseCurrencySchema,
  shoppingExpenseDateSchema,
  shoppingExpensePriceSchema,
  shoppingItemIdListSchema,
  shoppingItemNameSchema,
  shoppingMemberIdListSchema,
  type CostCategory,
} from '@trek/shared';

const packingAndBudgetOn = allAddonsGate(ADDON_IDS.PACKING, ADDON_IDS.BUDGET);
const canLogShoppingExpense = (ctx: McpContext) => canWrite(ctx.scopes, 'shopping') && canWrite(ctx.scopes, 'budget');

@McpController()
export class ShoppingBudgetMcp {
  constructor(
    private readonly shopping: ShoppingService,
    private readonly shoppingBudget: ShoppingBudgetService,
    readonly addons: AddonsService,
    private readonly guards: McpToolGuardsService,
  ) {}

  @Tool({
    name: 'log_shopping_expense',
    description:
      'Log one or more shopping list items as an expense in the trip Costs/Budget tab, linking and checking those items.',
    inputSchema: {
      tripId: idSchema,
      item_ids: shoppingItemIdListSchema.describe('Shopping item IDs covered by this expense'),
      total_price: shoppingExpensePriceSchema.describe('Total amount spent (positive number)'),
      name: shoppingItemNameSchema.optional().describe('Optional expense title (defaults from item names)'),
      currency: shoppingExpenseCurrencySchema
        .optional()
        .describe('3-letter ISO currency code (defaults to trip currency)'),
      category: shoppingCostCategorySchema
        .optional()
        .describe('Costs category (defaults to groceries/shopping/health based on items)'),
      expense_date: shoppingExpenseDateSchema.nullable().optional().describe('Expense date (YYYY-MM-DD)'),
      payer_id: idSchema.optional().describe('User ID of the person who paid (defaults to caller)'),
      member_ids: shoppingMemberIdListSchema
        .optional()
        .describe('User IDs sharing the cost equally (defaults to all trip members)'),
    },
    annotations: TOOL_ANNOTATIONS_NON_IDEMPOTENT,
    when: packingAndBudgetOn,
    access: canLogShoppingExpense,
  })
  async logShoppingExpense(
    {
      tripId,
      item_ids,
      total_price,
      name,
      currency,
      category,
      expense_date,
      payer_id,
      member_ids,
    }: {
      tripId: number;
      item_ids: number[];
      total_price: number;
      name?: string;
      currency?: string;
      category?: CostCategory;
      expense_date?: string | null;
      payer_id?: number;
      member_ids?: number[];
    },
    ctx: McpContext,
  ) {
    if (!(await this.shopping.verifyTripAccess(tripId, ctx.userId))) return noAccess();
    if (!(await this.guards.hasTripPermission('packing_edit', tripId, ctx.userId))) return permissionDenied();
    const writer = await this.guards.tripWriter(tripId, ctx.userId);
    const { budgetItem, items } = await this.shoppingBudget.transferToBudget(
      tripId,
      { item_ids, total_price, name, currency, category, expense_date, payer_id, member_ids },
      { id: writer.userId, role: writer.role },
    );
    this.guards.safeBroadcast(tripId, 'budget:created', { item: budgetItem });
    for (const item of items) {
      this.guards.safeBroadcast(tripId, 'shopping:updated', { item });
    }
    return ok({ budgetItem, items });
  }
}
