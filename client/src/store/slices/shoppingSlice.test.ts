import type { ShoppingItem } from '@trek/shared';
import { http, HttpResponse } from 'msw';
import { server } from '../../../tests/helpers/msw/server';
import { resetAllStores, seedStore } from '../../../tests/helpers/store';
import { notify } from '../notify';
import { useTripStore } from '../tripStore';

vi.mock('../notify', () => ({ notify: vi.fn() }));

function buildShoppingItem(overrides: Partial<ShoppingItem> = {}): ShoppingItem {
  return {
    id: 1,
    trip_id: 1,
    name: 'Olive oil',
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

beforeEach(() => {
  resetAllStores();
  server.resetHandlers();
  vi.mocked(notify).mockClear();
});

describe('shoppingSlice', () => {
  it('adds, updates, toggles, clears checked, reorders, and logs expense to budget', async () => {
    const first = buildShoppingItem({ id: 1, name: 'Olive oil', sort_order: 0 });
    const second = buildShoppingItem({ id: 2, name: 'Bread', category: 'bakery', sort_order: 1 });

    server.use(
      http.post('/api/trips/1/shopping', () => HttpResponse.json({ item: first }, { status: 201 })),
      http.put('/api/trips/1/shopping/1', async ({ request }) => {
        const body = (await request.json()) as Partial<ShoppingItem>;
        return HttpResponse.json({ item: { ...first, ...body } });
      }),
      http.put('/api/trips/1/shopping/reorder', () => HttpResponse.json({ success: true })),
      http.post('/api/trips/1/shopping/to-budget', () =>
        HttpResponse.json({
          budgetItem: {
            id: 55,
            trip_id: 1,
            name: 'Olive oil',
            category: 'groceries',
            total_price: 9.5,
            currency: 'EUR',
            sort_order: 0,
          },
          items: [{ ...first, checked: true, budget_item_id: 55 }],
        })
      ),
      http.delete('/api/trips/1/shopping/checked', () => HttpResponse.json({ deleted: 1, deletedIds: [1] }))
    );

    const added = await useTripStore.getState().addShoppingItem(1, { name: 'Olive oil', category: 'supermarket' });
    expect(added.id).toBe(1);
    expect(useTripStore.getState().shoppingItems).toHaveLength(1);

    seedStore(useTripStore, { shoppingItems: [first, second] });

    await useTripStore.getState().toggleShoppingItem(1, 1, true);
    expect(useTripStore.getState().shoppingItems[0].checked).toBe(true);

    await useTripStore.getState().reorderShoppingItems(1, [2, 1]);
    expect(useTripStore.getState().shoppingItems.map((i) => i.id)).toEqual([2, 1]);

    const res = await useTripStore.getState().transferShoppingToBudget(1, { item_ids: [1], total_price: 9.5 });
    expect(res.budgetItem.id).toBe(55);
    expect(useTripStore.getState().budgetItems.some((b) => b.id === 55)).toBe(true);
    expect(useTripStore.getState().shoppingItems.find((i) => i.id === 1)?.budget_item_id).toBe(55);

    const deleted = await useTripStore.getState().clearCheckedShoppingItems(1);
    expect(deleted).toBe(1);
    expect(useTripStore.getState().shoppingItems.map((i) => i.id)).toEqual([2]);
  });

  it('rolls back toggle and delete on server error', async () => {
    const item = buildShoppingItem({ id: 7, checked: false });
    seedStore(useTripStore, { shoppingItems: [item] });

    server.use(
      http.put('/api/trips/1/shopping/7', () => HttpResponse.json({ error: 'Boom' }, { status: 500 })),
      http.delete('/api/trips/1/shopping/7', () => HttpResponse.json({ error: 'No delete' }, { status: 500 }))
    );

    await useTripStore.getState().toggleShoppingItem(1, 7, true);
    expect(useTripStore.getState().shoppingItems[0].checked).toBe(false);
    expect(notify).toHaveBeenCalled();

    await expect(useTripStore.getState().deleteShoppingItem(1, 7)).rejects.toThrow('No delete');
    expect(useTripStore.getState().shoppingItems).toHaveLength(1);
  });

  it('applies remote WebSocket shopping events cleanly', () => {
    const item = buildShoppingItem({ id: 10, name: 'Coffee' });
    useTripStore.getState().handleRemoteEvent({ type: 'shopping:created', tripId: 1, item });
    expect(useTripStore.getState().shoppingItems).toEqual([item]);

    useTripStore.getState().handleRemoteEvent({
      type: 'shopping:batch-created',
      tripId: 1,
      items: [item, buildShoppingItem({ id: 11, name: 'Tea' })],
    });
    expect(useTripStore.getState().shoppingItems.map((i) => i.id)).toEqual([10, 11]);

    useTripStore.getState().handleRemoteEvent({
      type: 'shopping:updated',
      tripId: 1,
      item: { ...item, checked: true },
    });
    expect(useTripStore.getState().shoppingItems[0].checked).toBe(true);

    useTripStore.getState().handleRemoteEvent({
      type: 'shopping:reordered',
      tripId: 1,
      orderedIds: [11, 10],
    });
    expect(useTripStore.getState().shoppingItems.map((i) => i.id)).toEqual([11, 10]);

    useTripStore.getState().handleRemoteEvent({
      type: 'shopping:cleared',
      tripId: 1,
      deletedIds: [10],
    });
    expect(useTripStore.getState().shoppingItems.map((i) => i.id)).toEqual([11]);

    useTripStore.getState().handleRemoteEvent({
      type: 'shopping:deleted',
      tripId: 1,
      itemId: 11,
    });
    expect(useTripStore.getState().shoppingItems).toEqual([]);

    // Deleting a budget item (remotely or locally) clears budget_item_id on linked shopping items
    const linked = buildShoppingItem({ id: 20, name: 'Pasta', checked: true, budget_item_id: 77 });
    seedStore(useTripStore, {
      shoppingItems: [linked],
      budgetItems: [{ id: 77, trip_id: 1, name: 'Pasta', category: 'groceries', total_price: 5, sort_order: 0 }],
    });
    useTripStore.getState().handleRemoteEvent({ type: 'budget:deleted', tripId: 1, itemId: 77 });
    expect(useTripStore.getState().budgetItems).toEqual([]);
    expect(useTripStore.getState().shoppingItems[0].budget_item_id).toBeNull();
  });
});
