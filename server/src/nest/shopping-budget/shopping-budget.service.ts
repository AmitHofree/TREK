import { ADDON_IDS } from '../../addons';
import { AddonsService } from '../addons/addons.service';
import { BudgetService } from '../budget/budget.service';
import { forbidden, notFound } from '../common/domain-error';
import { toRowId } from '../common/row-id';
import { UnitOfWork } from '../database/unit-of-work';
import { PermissionsService } from '../permissions/permissions.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ShoppingService } from '../shopping/shopping.service';
import { TripAccessService } from '../trip-membership/trip-access.service';
import { Injectable } from '@nestjs/common';
import type {
  BudgetItem,
  CostCategory,
  ShoppingItem,
  ShoppingToBudgetRequest,
  TrekWsPayload,
  TrekWsTripEventName,
} from '@trek/shared';

function defaultBudgetCategory(items: ShoppingItem[]): CostCategory {
  const categories = new Set(items.map((i) => (i.category || '').toLowerCase()));
  if (categories.size === 1) {
    const only = [...categories][0];
    if (only === 'souvenirs') return 'shopping';
    if (only === 'drugstore') return 'health';
  }
  return 'groceries';
}

function defaultExpenseName(items: ShoppingItem[]): string {
  if (items.length === 1) return items[0].name;
  const preview = items
    .slice(0, 2)
    .map((i) => i.name)
    .join(', ');
  const rest = items.length - 2;
  return rest > 0 ? `${preview} +${rest}` : preview;
}

/**
 * Leaf orchestrator bridging shopping items and Costs/Budget so the shopping
 * domain itself stays free of any dependency on budget (avoiding a domain cycle
 * with trips/trip-read-model).
 */
@Injectable()
export class ShoppingBudgetService {
  constructor(
    private readonly shopping: ShoppingService,
    private readonly budget: BudgetService,
    private readonly addons: AddonsService,
    private readonly permissions: PermissionsService,
    private readonly realtime: RealtimeService,
    private readonly tripsRepo: TripAccessService,
    private readonly uow: UnitOfWork,
  ) {}

  broadcast<E extends TrekWsTripEventName>(
    tripId: string | number,
    event: E,
    payload: TrekWsPayload<E>,
    socketId: string | undefined,
  ): void {
    this.realtime.broadcast(tripId, event, payload, socketId);
  }

  async transferToBudget(
    tripId: string | number,
    data: ShoppingToBudgetRequest,
    user: { id: number; role: string },
  ): Promise<{ budgetItem: BudgetItem; items: ShoppingItem[] }> {
    const tid = toRowId(tripId);
    if (tid === null) throw notFound('Trip not found');

    const trip = await this.tripsRepo.findAccessible(tid, user.id);
    if (!trip) throw notFound('Trip not found');

    if (!(await this.addons.isEnabledForTrip(tid, ADDON_IDS.BUDGET))) {
      throw notFound('Budget addon is not enabled');
    }

    const canEditBudget = await this.permissions.checkPermission(
      'budget_edit',
      user.role,
      trip.user_id,
      user.id,
      trip.user_id !== user.id,
    );
    if (!canEditBudget) throw forbidden('No permission');

    const uniqueIds = [...new Set(data.item_ids)];
    const items = await this.shopping.findItemsByIds(tid, uniqueIds);
    if (items.length !== uniqueIds.length) throw notFound('Item not found');

    const roster = await this.budget.allowedParticipantIds(tid, null);
    const payerId = data.payer_id && roster.has(data.payer_id) ? data.payer_id : user.id;
    const memberIds =
      data.member_ids && data.member_ids.length > 0 ? data.member_ids.filter((uid) => roster.has(uid)) : [...roster];

    const budgetInput = {
      name: data.name || defaultExpenseName(items),
      category: data.category ?? defaultBudgetCategory(items),
      total_price: data.total_price,
      currency: data.currency ? data.currency.toUpperCase() : null,
      expense_date: data.expense_date ?? null,
      payers: [{ user_id: payerId, amount: data.total_price }],
      member_ids: memberIds.length > 0 ? memberIds : [payerId],
    };

    await this.budget.freezeForeignRate(tid, budgetInput);

    return await this.uow.transactional(async () => {
      const created = await this.budget.createBudgetItem(tid, budgetInput);
      if (!created) throw notFound('Budget item could not be created');
      const linked = await this.shopping.linkItemsToBudget(tid, uniqueIds, created.id);
      return { budgetItem: created, items: linked };
    });
  }
}
