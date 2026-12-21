import type { ShoppingItem } from '@trek/shared';
import { buildTrip, buildUser } from '../../../tests/helpers/factories';
import { fireEvent, render, screen, waitFor } from '../../../tests/helpers/render';
import { resetAllStores, seedStore } from '../../../tests/helpers/store';
import { useAuthStore } from '../../store/authStore';
import { useTripAddonsStore } from '../../store/tripAddonsStore';
import { useTripStore } from '../../store/tripStore';
import type { BudgetItem } from '../../types';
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
  it('renders EmptyState and adds an item with a custom category via modal', async () => {
    const addSpy = vi.fn(async () => buildItem({ id: 5, name: 'Headlamp', category: 'Camping gear', quantity: 1 }));
    useTripStore.setState({ addShoppingItem: addSpy });

    const { rerender } = render(<ShoppingListPanel tripId={10} items={[]} addItemSignal={0} />);
    expect(screen.getByText('Your shopping list is empty. Add items to get started.')).toBeInTheDocument();

    rerender(<ShoppingListPanel tripId={10} items={[]} addItemSignal={1} />);
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(screen.getByPlaceholderText('Add an item to buy…'), { target: { value: 'Headlamp' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add category' }));
    const nameInput = await screen.findByPlaceholderText('Category name');
    fireEvent.change(nameInput, {
      target: { value: 'Camping gear' },
    });
    const nameDialog = nameInput.closest('[role="dialog"]');
    const confirmBtn = Array.from(nameDialog?.querySelectorAll('button') ?? []).find(
      (b) => b.textContent?.trim() === 'Add'
    );
    expect(confirmBtn).toBeDefined();
    if (confirmBtn) fireEvent.click(confirmBtn);
    const submitBtn = Array.from(dialog.querySelectorAll('button')).find((b) => b.getAttribute('type') === 'submit');
    expect(submitBtn).toBeDefined();
    if (submitBtn) fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(addSpy).toHaveBeenCalledWith(10, {
        name: 'Headlamp',
        quantity: 1,
        category: 'Camping gear',
        note: null,
      });
    });
  });

  it('pre-selects Shopping category when logging a new shopping expense', async () => {
    const items = [buildItem({ id: 1, name: 'Apples', category: 'supermarket', checked: false })];
    render(<ShoppingListPanel tripId={10} items={items} />);

    fireEvent.click(screen.getByRole('button', { name: 'Log as expense' }));
    expect(await screen.findByText('Log shopping expense')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Category' })).toHaveTextContent('Shopping');
  });

  it('supports Hide bought toggle and editing/rescinding a logged Costs expense', async () => {
    const updateBudgetSpy = vi.fn(
      async () => ({ id: 9, trip_id: 10, name: 'Olive oil', category: 'shopping', total_price: 15 }) as BudgetItem
    );
    const deleteBudgetSpy = vi.fn(async () => undefined);
    const updateShoppingSpy = vi.fn(async () => buildItem({ id: 1, checked: true, budget_item_id: null }));
    const linkedBudget: BudgetItem = {
      id: 9,
      trip_id: 10,
      name: 'Olive oil',
      category: 'shopping',
      total_price: 12.5,
      currency: 'EUR',
      sort_order: 0,
    };

    useTripStore.setState({
      budgetItems: [linkedBudget],
      updateBudgetItem: updateBudgetSpy,
      deleteBudgetItem: deleteBudgetSpy,
      updateShoppingItem: updateShoppingSpy,
    });

    const items = [
      buildItem({ id: 1, name: 'Olive oil', quantity: 2, checked: true, budget_item_id: 9 }),
      buildItem({ id: 2, name: 'Water', quantity: 4, category: 'drinks', checked: false }),
    ];

    render(<ShoppingListPanel tripId={10} items={items} />);
    expect(screen.getByText('Olive oil')).toBeInTheDocument();
    expect(screen.getByText('Water')).toBeInTheDocument();

    // Clicking "In Costs" opens Edit shopping expense modal with Delete expense & Unlink
    fireEvent.click(screen.getByRole('button', { name: 'In Costs' }));
    expect(await screen.findByText('Edit shopping expense')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete expense' }));
    await waitFor(() => expect(deleteBudgetSpy).toHaveBeenCalledWith(10, 9));

    // Toggle Hide bought hides bought items without deleting them
    fireEvent.click(screen.getByRole('button', { name: /Hide bought/i }));
    expect(screen.queryByText('Olive oil')).not.toBeInTheDocument();
    expect(screen.getByText('Water')).toBeInTheDocument();
  });
});
