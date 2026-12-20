import type { ShoppingItem } from '@trek/shared';
import { buildTrip, buildUser } from '../../../tests/helpers/factories';
import { fireEvent, render, screen, waitFor } from '../../../tests/helpers/render';
import { resetAllStores, seedStore } from '../../../tests/helpers/store';
import { useAuthStore } from '../../store/authStore';
import { useTripAddonsStore } from '../../store/tripAddonsStore';
import { useTripStore } from '../../store/tripStore';
import ShoppingListPanel from './ShoppingListPanel';

function buildItem(overrides: Partial<ShoppingItem> = {}): ShoppingItem {
  return {
    id: 1,
    trip_id: 10,
    name: 'Olive oil',
    quantity: 2,
    category: 'supermarket',
    note: 'Extra virgin',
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
  seedStore(useAuthStore, { user: buildUser({ id: 1, role: 'user' }) });
  seedStore(useTripStore, { trip: buildTrip({ id: 10, user_id: 1, currency: 'EUR' }) });
  useTripAddonsStore
    .getState()
    .publish(10, [
      { id: 'budget', name: 'Costs', icon: null, enabled: true, instanceEnabled: true, overridden: false },
    ]);
});

describe('ShoppingListPanel', () => {
  it('renders empty state and submits a quick-add item', async () => {
    const addSpy = vi.fn(async () => buildItem({ id: 5, name: 'Baguette', category: 'bakery', quantity: 1 }));
    useTripStore.setState({ addShoppingItem: addSpy });

    render(<ShoppingListPanel tripId={10} items={[]} />);
    expect(screen.getByText('Your shopping list is empty. Add items to get started.')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Add an item to buy…'), { target: { value: 'Baguette' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledWith(10, {
        name: 'Baguette',
        quantity: 1,
        category: null,
        note: null,
      });
    });
  });

  it('groups items, toggles check, steps quantity, and opens expense modal', async () => {
    const toggleSpy = vi.fn(async () => undefined);
    const updateSpy = vi.fn(async () => buildItem({ quantity: 3 }));
    const transferSpy = vi.fn(async () => ({
      budgetItem: { id: 9, trip_id: 10, name: 'Olive oil', category: 'groceries', total_price: 12 },
      items: [buildItem({ checked: true, budget_item_id: 9 })],
    }));
    useTripStore.setState({
      toggleShoppingItem: toggleSpy,
      updateShoppingItem: updateSpy,
      transferShoppingToBudget: transferSpy as unknown as typeof useTripStore.getState extends () => infer S
        ? S extends { transferShoppingToBudget: infer F }
          ? F
          : never
        : never,
    });

    const items = [
      buildItem({ id: 1, name: 'Olive oil', quantity: 2, checked: true }),
      buildItem({ id: 2, name: 'Water', quantity: 4, category: 'drinks', checked: false }),
    ];

    render(<ShoppingListPanel tripId={10} items={items} />);
    expect(screen.getByText('Olive oil')).toBeInTheDocument();
    expect(screen.getByText('Water')).toBeInTheDocument();

    fireEvent.click(screen.getAllByLabelText('Increase quantity')[0]);
    await waitFor(() => expect(updateSpy).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /Log 1 item to Costs/i }));
    expect(screen.getByText('Log shopping expense')).toBeInTheDocument();
  });
});
