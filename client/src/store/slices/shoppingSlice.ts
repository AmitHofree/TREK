import type {
  ShoppingCreateItemRequest,
  ShoppingItem,
  ShoppingToBudgetRequest,
  ShoppingToBudgetResponse,
  ShoppingUpdateItemRequest,
} from '@trek/shared';
import type { StoreApi } from 'zustand';
import { shoppingRepo } from '../../repo/shoppingRepo';
import type { BudgetItem } from '../../types';
import { getApiErrorMessage } from '../../types';
import { notify } from '../notify';
import type { TripStoreState } from '../tripStore';

type SetState = StoreApi<TripStoreState>['setState'];
type GetState = StoreApi<TripStoreState>['getState'];

export interface ShoppingSlice {
  addShoppingItem: (tripId: number | string, data: ShoppingCreateItemRequest) => Promise<ShoppingItem>;
  updateShoppingItem: (tripId: number | string, id: number, data: ShoppingUpdateItemRequest) => Promise<ShoppingItem>;
  deleteShoppingItem: (tripId: number | string, id: number) => Promise<void>;
  toggleShoppingItem: (tripId: number | string, id: number, checked: boolean) => Promise<void>;
  clearCheckedShoppingItems: (tripId: number | string) => Promise<number>;
  reorderShoppingItems: (tripId: number | string, orderedIds: number[]) => Promise<void>;
  transferShoppingToBudget: (
    tripId: number | string,
    data: ShoppingToBudgetRequest
  ) => Promise<ShoppingToBudgetResponse>;
}

export const createShoppingSlice = (set: SetState, get: GetState): ShoppingSlice => ({
  addShoppingItem: async (tripId, data) => {
    try {
      const result = await shoppingRepo.create(tripId, data);
      set((state) => ({
        shoppingItems: state.shoppingItems.some((i) => i.id === result.item.id)
          ? state.shoppingItems.map((i) => (i.id === result.item.id ? result.item : i))
          : [...state.shoppingItems, result.item],
      }));
      return result.item;
    } catch (err: unknown) {
      throw new Error(getApiErrorMessage(err, 'Error adding shopping item'), { cause: err });
    }
  },

  updateShoppingItem: async (tripId, id, data) => {
    try {
      const result = await shoppingRepo.update(tripId, id, data);
      set((state) => ({
        shoppingItems: state.shoppingItems.map((item) => (item.id === id ? result.item : item)),
      }));
      return result.item;
    } catch (err: unknown) {
      throw new Error(getApiErrorMessage(err, 'Error updating shopping item'), { cause: err });
    }
  },

  deleteShoppingItem: async (tripId, id) => {
    const prev = get().shoppingItems;
    set((state) => ({ shoppingItems: state.shoppingItems.filter((item) => item.id !== id) }));
    try {
      await shoppingRepo.delete(tripId, id);
    } catch (err: unknown) {
      set({ shoppingItems: prev });
      throw new Error(getApiErrorMessage(err, 'Error deleting shopping item'), { cause: err });
    }
  },

  toggleShoppingItem: async (tripId, id, checked) => {
    set((state) => ({
      shoppingItems: state.shoppingItems.map((item) => (item.id === id ? { ...item, checked } : item)),
    }));
    try {
      const result = await shoppingRepo.update(tripId, id, { checked });
      set((state) => ({
        shoppingItems: state.shoppingItems.map((item) => (item.id === id ? result.item : item)),
      }));
    } catch (err: unknown) {
      set((state) => ({
        shoppingItems: state.shoppingItems.map((item) => (item.id === id ? { ...item, checked: !checked } : item)),
      }));
      notify(getApiErrorMessage(err, 'Error updating shopping item'), 'error');
    }
  },

  clearCheckedShoppingItems: async (tripId) => {
    const prev = get().shoppingItems;
    set((state) => ({ shoppingItems: state.shoppingItems.filter((item) => !item.checked) }));
    try {
      const result = await shoppingRepo.clearChecked(tripId);
      return result.deleted;
    } catch (err: unknown) {
      set({ shoppingItems: prev });
      throw new Error(getApiErrorMessage(err, 'Error clearing checked items'), { cause: err });
    }
  },

  reorderShoppingItems: async (tripId, orderedIds) => {
    const prev = get().shoppingItems;
    set((state) => {
      const byId = new Map(state.shoppingItems.map((i) => [i.id, i]));
      const reordered = orderedIds
        .map((id) => byId.get(id))
        .filter((i): i is ShoppingItem => i !== undefined)
        .map((item, idx): ShoppingItem => ({ ...item, sort_order: idx }));
      const remaining = state.shoppingItems.filter((i) => !orderedIds.includes(i.id));
      return { shoppingItems: [...reordered, ...remaining] };
    });
    try {
      await shoppingRepo.reorder(tripId, orderedIds);
    } catch (err: unknown) {
      set({ shoppingItems: prev });
      notify(getApiErrorMessage(err, 'Error reordering shopping list'), 'error');
    }
  },

  transferShoppingToBudget: async (tripId, data) => {
    try {
      const result = await shoppingRepo.toBudget(tripId, data);
      const updatedById = new Map(result.items.map((i) => [i.id, i]));
      const createdBudget = result.budgetItem as BudgetItem;
      set((state) => ({
        shoppingItems: state.shoppingItems.map((item) => updatedById.get(item.id) ?? item),
        budgetItems: state.budgetItems.some((b) => b.id === createdBudget.id)
          ? state.budgetItems.map((b) => (b.id === createdBudget.id ? createdBudget : b))
          : [...state.budgetItems, createdBudget],
      }));
      return result;
    } catch (err: unknown) {
      throw new Error(getApiErrorMessage(err, 'Error logging expense'), { cause: err });
    }
  },
});
