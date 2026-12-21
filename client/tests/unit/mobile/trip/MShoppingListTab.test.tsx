import type { ShoppingItem } from '@trek/shared';
import MShoppingListTab from '../../../../src/mobile/screens/trip/tabs/MShoppingListTab';
import { useAuthStore } from '../../../../src/store/authStore';
import { useTripStore } from '../../../../src/store/tripStore';
import { buildTrip, buildUser } from '../../../helpers/factories';
import { buildPlanner } from '../../../helpers/mobileTrip';
import { fireEvent, render, screen } from '../../../helpers/render';
import { resetAllStores, seedStore } from '../../../helpers/store';

const sampleItem: ShoppingItem = {
  id: 1,
  trip_id: 1,
  name: 'Espresso beans',
  quantity: 2,
  category: 'supermarket',
  note: 'Whole bean',
  checked: false,
  budget_item_id: null,
  sort_order: 0,
  created_at: null,
  updated_at: null,
};

beforeEach(() => {
  resetAllStores();
  seedStore(useAuthStore, { user: buildUser({ id: 1 }) });
  seedStore(useTripStore, { trip: buildTrip({ id: 1, user_id: 1, currency: 'EUR' }) });
});

describe('MShoppingListTab', () => {
  it('renders items, filters, and lets the user toggle items', () => {
    const toggleSpy = vi.fn(async () => undefined);
    useTripStore.setState({ toggleShoppingItem: toggleSpy });
    const planner = buildPlanner({ shoppingItems: [sampleItem] });

    render(<MShoppingListTab planner={planner} />);
    expect(screen.getByText('Espresso beans')).toBeInTheDocument();
    expect(screen.getByText('Whole bean')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mark as bought' }));
    expect(toggleSpy).toHaveBeenCalledWith(1, 1, true);

    fireEvent.click(screen.getByText('Espresso beans'));
    expect(screen.getByText('Edit item')).toBeInTheDocument();
  });

  it('renders empty state when there are no shopping items', () => {
    const planner = buildPlanner({ shoppingItems: [] });
    render(<MShoppingListTab planner={planner} />);
    expect(screen.getByText('Your shopping list is empty. Add items to get started.')).toBeInTheDocument();
  });
});
