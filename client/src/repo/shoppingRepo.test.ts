import { http, HttpResponse } from 'msw';
import { server } from '../../tests/helpers/msw/server';
import { clearAll, offlineDb } from '../db/offlineDb';
import { setForcedOffline } from '../sync/networkMode';
import { shoppingRepo } from './shoppingRepo';

beforeEach(async () => {
  server.resetHandlers();
  setForcedOffline(false);
  await clearAll();
});

afterEach(() => {
  setForcedOffline(false);
});

describe('shoppingRepo (online + offline)', () => {
  it('fetches online, caches in Dexie, and falls back to Dexie offline', async () => {
    const row = {
      id: 1,
      trip_id: 5,
      name: 'Apples',
      quantity: 3,
      category: 'supermarket',
      note: null,
      checked: false,
      budget_item_id: null,
      sort_order: 0,
      created_at: null,
      updated_at: null,
    };
    server.use(http.get('/api/trips/5/shopping', () => HttpResponse.json({ items: [row] })));

    const online = await shoppingRepo.list(5);
    expect(online.items).toEqual([row]);
    // Give fire-and-forget replaceTripRows a tick
    await vi.waitFor(async () => {
      expect(await offlineDb.shoppingItems.where('trip_id').equals(5).count()).toBe(1);
    });

    setForcedOffline(true);
    const offline = await shoppingRepo.list(5);
    expect(offline.items).toEqual([row]);
  });

  it('queues creates, updates, clears, and deletes offline with temp negative ids', async () => {
    setForcedOffline(true);
    const { item } = await shoppingRepo.create(5, { name: 'Bread', quantity: 2, category: 'bakery' });
    expect(item.id).toBeLessThan(0);
    expect(item.quantity).toBe(2);
    expect(await offlineDb.mutationQueue.count()).toBe(1);

    const updated = await shoppingRepo.update(5, item.id, { checked: true, quantity: 3 });
    expect(updated.item.checked).toBe(true);
    expect(updated.item.quantity).toBe(3);

    const cleared = await shoppingRepo.clearChecked(5);
    expect(cleared.deleted).toBe(1);
    expect(await offlineDb.shoppingItems.where('trip_id').equals(5).count()).toBe(0);
  });
});
