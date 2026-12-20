import { ShoppingItems } from '../../db/entities/ShoppingItems.entity';
import type { ShoppingItemRow, ShoppingItemsRepository } from '../../db/repositories/ShoppingItems.repository';
import { dbNow } from '../../db/types';
import type { User } from '../../types';
import { notFound } from '../common/domain-error';
import { toRowId } from '../common/row-id';
import { requireTripWrite, restTripWriter, type TripWriter } from '../common/trip-writer';
import { UnitOfWork } from '../database/unit-of-work';
import { PermissionsService } from '../permissions/permissions.service';
import { RealtimeService } from '../realtime/realtime.service';
import { TripAccessService } from '../trip-membership/trip-access.service';
import { InjectRepository } from '@mikro-orm/nestjs';
import { Injectable } from '@nestjs/common';
import type {
  ShoppingCreateItemRequest,
  ShoppingItem,
  ShoppingUpdateItemRequest,
  TrekWsPayload,
  TrekWsTripEventName,
} from '@trek/shared';

@Injectable()
export class ShoppingService {
  constructor(
    private readonly permissions: PermissionsService,
    private readonly realtime: RealtimeService,
    private readonly uow: UnitOfWork,
    private readonly tripsRepo: TripAccessService,
    @InjectRepository(ShoppingItems) private readonly shoppingItemsRepo: ShoppingItemsRepository,
  ) {}

  private toItem(row: ShoppingItemRow): ShoppingItem {
    return {
      id: row.id,
      trip_id: row.trip_id,
      name: row.name,
      quantity: row.quantity,
      category: row.category ?? null,
      note: row.note ?? null,
      checked: Boolean(row.checked),
      budget_item_id: row.budget_item_id ?? null,
      sort_order: row.sort_order,
      created_at: row.created_at ?? null,
      updated_at: row.updated_at ?? null,
    };
  }

  private resolveTripId(tripId: string | number): number {
    const id = toRowId(tripId);
    if (id === null) throw notFound('Trip not found');
    return id;
  }

  async verifyTripAccess(tripId: string | number, userId: number) {
    return await this.tripsRepo.findAccessible(tripId, userId);
  }

  broadcast<E extends TrekWsTripEventName>(
    tripId: string | number,
    event: E,
    payload: TrekWsPayload<E>,
    socketId: string | undefined,
  ): void {
    this.realtime.broadcast(tripId, event, payload, socketId);
  }

  restWriter(tripId: string, user: User, socketId: string | undefined): TripWriter {
    return restTripWriter(this.realtime, tripId, user, socketId);
  }

  async listItems(tripId: string | number): Promise<ShoppingItem[]> {
    const tid = this.resolveTripId(tripId);
    const rows = await this.shoppingItemsRepo.listForTrip(tid);
    return rows.map((r) => this.toItem(r));
  }

  async findItemsByIds(tripId: string | number, ids: number[]): Promise<ShoppingItem[]> {
    const tid = this.resolveTripId(tripId);
    const rows = await this.shoppingItemsRepo.findManyInTrip(ids, tid);
    return rows.map((r) => this.toItem(r));
  }

  async linkItemsToBudget(tripId: string | number, ids: number[], budgetItemId: number): Promise<ShoppingItem[]> {
    const tid = this.resolveTripId(tripId);
    await this.shoppingItemsRepo.linkToBudgetItem(ids, tid, budgetItemId, dbNow());
    const rows = await this.shoppingItemsRepo.findManyInTrip(ids, tid);
    return rows.map((r) => this.toItem(r));
  }

  async createItem(tripId: string | number, data: ShoppingCreateItemRequest): Promise<ShoppingItem> {
    const tid = this.resolveTripId(tripId);
    const now = dbNow();
    const id = await this.uow.transactional(async () => {
      const maxOrder = await this.shoppingItemsRepo.maxSortOrder(tid);
      return await this.shoppingItemsRepo.insertItem({
        trip_id: tid,
        name: data.name,
        quantity: data.quantity ?? 1,
        category: data.category || null,
        note: data.note || null,
        checked: data.checked ? 1 : 0,
        sort_order: (maxOrder ?? -1) + 1,
        updated_at: now,
      });
    });

    const row = await this.shoppingItemsRepo.findById(id);
    if (!row) throw notFound('Item not found');
    return this.toItem(row);
  }

  async createBatch(tripId: string | number, items: ShoppingCreateItemRequest[]): Promise<ShoppingItem[]> {
    const tid = this.resolveTripId(tripId);
    const now = dbNow();
    const createdIds = await this.uow.transactional(async () => {
      const startOrder = ((await this.shoppingItemsRepo.maxSortOrder(tid)) ?? -1) + 1;
      return await Promise.all(
        items.map((data, idx) =>
          this.shoppingItemsRepo.insertItem({
            trip_id: tid,
            name: data.name,
            quantity: data.quantity ?? 1,
            category: data.category || null,
            note: data.note || null,
            checked: data.checked ? 1 : 0,
            sort_order: startOrder + idx,
            updated_at: now,
          }),
        ),
      );
    });

    const rows = await this.shoppingItemsRepo.findManyInTrip(createdIds, tid);
    return rows.map((r) => this.toItem(r));
  }

  async updateItem(
    tripId: string | number,
    id: number,
    data: ShoppingUpdateItemRequest,
    bodyKeys: string[],
  ): Promise<ShoppingItem | null> {
    const tid = this.resolveTripId(tripId);
    const existing = await this.shoppingItemsRepo.findInTrip(id, tid);
    if (!existing) return null;

    await this.shoppingItemsRepo.update(id, {
      name: [data.name !== undefined, data.name ?? existing.name],
      quantity: [data.quantity !== undefined, data.quantity ?? existing.quantity],
      category: [bodyKeys.includes('category'), data.category || null],
      note: [bodyKeys.includes('note'), data.note || null],
      checked: [data.checked !== undefined, data.checked ? 1 : 0],
      budget_item_id: [bodyKeys.includes('budget_item_id'), null],
      updated_at: [true, dbNow()],
    });

    const updated = await this.shoppingItemsRepo.findById(id);
    return updated ? this.toItem(updated) : null;
  }

  async deleteItem(tripId: string | number, id: number): Promise<boolean> {
    const tid = this.resolveTripId(tripId);
    const exists = await this.shoppingItemsRepo.existsInTrip(id, tid);
    if (!exists) return false;
    await this.shoppingItemsRepo.deleteById(id);
    return true;
  }

  async clearChecked(tripId: string | number): Promise<number[]> {
    const tid = this.resolveTripId(tripId);
    return await this.shoppingItemsRepo.deleteCheckedInTrip(tid);
  }

  async reorderItems(tripId: string | number, orderedIds: number[]): Promise<void> {
    const tid = this.resolveTripId(tripId);
    await this.uow.transactional(async () => {
      await Promise.all(orderedIds.map((id, index) => this.shoppingItemsRepo.setSortOrder(id, tid, index)));
    });
  }

  async reorder(tripId: string | number, orderedIds: number[], writer: TripWriter): Promise<void> {
    await requireTripWrite({ access: this.tripsRepo, permissions: this.permissions }, 'packing_edit', tripId, writer);
    await this.reorderItems(tripId, orderedIds);
    writer.events.emit('shopping:reordered', { orderedIds });
  }

  /**
   * Copies shopping items from sourceTripId to targetTripId inside the caller's
   * transaction (checked reset to 0, budget link cleared).
   */
  async copyForTrip(sourceTripId: string | number, targetTripId: number): Promise<void> {
    const sid = this.resolveTripId(sourceTripId);
    const oldItems = await this.shoppingItemsRepo.listAllForTrip(sid);
    await Promise.all(
      oldItems.map((item) =>
        this.shoppingItemsRepo.insertCopy({
          trip_id: targetTripId,
          name: item.name,
          quantity: item.quantity,
          category: item.category,
          note: item.note,
          sort_order: item.sort_order,
        }),
      ),
    );
  }
}
