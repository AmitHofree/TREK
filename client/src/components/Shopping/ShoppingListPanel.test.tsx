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
  it('renders EmptyState and opens the Add Item modal from addItemSignal', async () => {
    const addSpy = vi.fn(async () => buildItem({ id: 5, name: 'Baguette', category: 'bakery', quantity: 2 }));
    useTripStore.setState({ addShoppingItem: addSpy });

    const { rerender } = render(<ShoppingListPanel tripId={10} items={[]} addItemSignal={0} />);
    expect(screen.getByText('Your shopping list is empty. Add items to get started.')).toBeInTheDocument();

    // Header bar's Add button increments addItemSignal and opens DialogShell
    rerender(<ShoppingListPanel tripId={10} items={[]} addItemSignal={1} />);
    const dialog = await screen.findByRole('dialog');
    const nameInput = screen.getByPlaceholderText('Add an item to buy…');
    fireEvent.change(nameInput, { target: { value: 'Baguette' } });
    fireEvent.click(screen.getByRole('button', { name: 'Bakery' }));
    const submitBtn = Array.from(dialog.querySelectorAll('button')).find((b) => b.getAttribute('type') === 'submit');
    expect(submitBtn).toBeDefined();
    if (submitBtn) fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledWith(10, {
        name: 'Baguette',
        quantity: 1,
        category: 'bakery',
        note: null,
      });
    });
  });

  it('groups items in category cards, steps quantity, edits in modal, and opens expense modal', async () => {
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

    // Clicking an item opens the edit modal
    fireEvent.click(screen.getByText('Olive oil'));
    expect(await screen.findByText('Edit item')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    // Log checked item to Costs opens DialogShell
    fireEvent.click(screen.getByRole('button', { name: /Log 1 item to Costs/i }));
    expect(await screen.findByText('Log shopping expense')).toBeInTheDocument();
  });
});
