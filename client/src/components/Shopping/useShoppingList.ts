import { SHOPPING_PRESET_CATEGORIES, type CostCategory, type ShoppingItem } from '@trek/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNetworkMode } from '../../hooks/useNetworkMode';
import { useTranslation } from '../../i18n';
import { useAuthStore } from '../../store/authStore';
import { useCanDo } from '../../store/permissionsStore';
import { useTripAddonEnabled } from '../../store/tripAddonsStore';
import { useTripStore } from '../../store/tripStore';
import type { TripMember } from '../../types';
import { useToast } from '../shared/Toast';
import {
  defaultCostCategoryForItems,
  defaultExpenseNameForItems,
  groupShoppingItems,
  shoppingCategories,
  shoppingCounts,
  todayIsoDate,
  type ShoppingFilter,
} from './shoppingListModel';

export interface UseShoppingListOptions {
  tripId: number;
  items: ShoppingItem[];
  tripMembers?: TripMember[];
  /** Incremented by the Lists header bar's primary Add button to open the item modal. */
  addItemSignal?: number;
}

function useShoppingItemModal(
  tripId: number,
  canEdit: boolean,
  addItemSignal: number,
  t: ReturnType<typeof useTranslation>['t'],
  toast: ReturnType<typeof useToast>
) {
  const addShoppingItem = useTripStore((s) => s.addShoppingItem);
  const updateShoppingItem = useTripStore((s) => s.updateShoppingItem);
  const deleteShoppingItem = useTripStore((s) => s.deleteShoppingItem);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formQuantity, setFormQuantity] = useState(1);
  const [formCategory, setFormCategory] = useState('');
  const [formNote, setFormNote] = useState('');
  const [savingItem, setSavingItem] = useState(false);

  const openCreateModal = useCallback(
    (presetCategory?: string | null) => {
      if (!canEdit) return;
      setEditingItem(null);
      setFormName('');
      setFormQuantity(1);
      setFormCategory(presetCategory ?? '');
      setFormNote('');
      setItemModalOpen(true);
    },
    [canEdit]
  );

  const openEditModal = useCallback((item: ShoppingItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormQuantity(item.quantity);
    setFormCategory(item.category ?? '');
    setFormNote(item.note ?? '');
    setItemModalOpen(true);
  }, []);

  const closeItemModal = useCallback(() => {
    setItemModalOpen(false);
    setEditingItem(null);
  }, []);

  const lastHandledSignal = useRef(addItemSignal);
  useEffect(() => {
    if (addItemSignal !== lastHandledSignal.current && addItemSignal > 0) {
      openCreateModal();
    }
    lastHandledSignal.current = addItemSignal;
  }, [addItemSignal, openCreateModal]);

  const saveItemModal = useCallback(async () => {
    if (!canEdit || savingItem) return;
    const trimmed = formName.trim();
    if (!trimmed) return;
    const payload = {
      name: trimmed,
      quantity: Math.max(1, Math.min(9999, Math.round(formQuantity) || 1)),
      category: formCategory.trim() || null,
      note: formNote.trim() || null,
    };
    setSavingItem(true);
    try {
      if (editingItem) {
        await updateShoppingItem(tripId, editingItem.id, payload);
      } else {
        await addShoppingItem(tripId, payload);
      }
      setItemModalOpen(false);
      setEditingItem(null);
    } catch {
      toast.error(t(editingItem ? 'shopping.error.update' : 'shopping.error.add'));
    } finally {
      setSavingItem(false);
    }
  }, [
    canEdit,
    savingItem,
    formName,
    formQuantity,
    formCategory,
    formNote,
    editingItem,
    updateShoppingItem,
    addShoppingItem,
    tripId,
    toast,
    t,
  ]);

  const deleteEditingItem = useCallback(async () => {
    if (!editingItem || !canEdit || savingItem) return;
    setSavingItem(true);
    try {
      await deleteShoppingItem(tripId, editingItem.id);
      setItemModalOpen(false);
      setEditingItem(null);
    } catch {
      toast.error(t('shopping.error.delete'));
    } finally {
      setSavingItem(false);
    }
  }, [editingItem, canEdit, savingItem, deleteShoppingItem, tripId, toast, t]);

  return {
    itemModalOpen,
    editingItem,
    formName,
    setFormName,
    formQuantity,
    setFormQuantity,
    formCategory,
    setFormCategory,
    formNote,
    setFormNote,
    savingItem,
    openCreateModal,
    openEditModal,
    closeItemModal,
    saveItemModal,
    deleteEditingItem,
  };
}

function useShoppingExpense(opts: {
  tripId: number;
  canLogExpense: boolean;
  tripCurrency: string;
  currentUserId: number | null;
  tripMembers: TripMember[];
  t: ReturnType<typeof useTranslation>['t'];
  toast: ReturnType<typeof useToast>;
}) {
  const { tripId, canLogExpense, tripCurrency, currentUserId, tripMembers, t, toast } = opts;
  const transferShoppingToBudget = useTripStore((s) => s.transferShoppingToBudget);
  const [expenseItems, setExpenseItems] = useState<ShoppingItem[] | null>(null);
  const [expenseName, setExpenseName] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCurrency, setExpenseCurrency] = useState(tripCurrency);
  const [expenseCategory, setExpenseCategory] = useState<CostCategory>('groceries');
  const [expenseDate, setExpenseDate] = useState(todayIsoDate);
  const [expensePayerId, setExpensePayerId] = useState<number | null>(currentUserId);
  const [expenseMemberIds, setExpenseMemberIds] = useState<number[]>([]);
  const [submittingExpense, setSubmittingExpense] = useState(false);

  const openExpenseForItems = useCallback(
    (targetItems: ShoppingItem[]) => {
      const valid = targetItems.filter((i) => i.id > 0);
      if (valid.length === 0 || !canLogExpense) return;
      const memberIds = tripMembers.map((m) => m.id);
      const defaultPayer =
        currentUserId && (memberIds.length === 0 || memberIds.includes(currentUserId))
          ? currentUserId
          : (memberIds[0] ?? null);
      setExpenseItems(valid);
      setExpenseName(defaultExpenseNameForItems(valid));
      setExpenseAmount('');
      setExpenseCurrency(tripCurrency);
      setExpenseCategory(defaultCostCategoryForItems(valid));
      setExpenseDate(todayIsoDate());
      setExpensePayerId(defaultPayer);
      setExpenseMemberIds(memberIds.length > 0 ? memberIds : defaultPayer ? [defaultPayer] : []);
    },
    [canLogExpense, tripMembers, currentUserId, tripCurrency]
  );

  const closeExpense = useCallback(() => setExpenseItems(null), []);
  const toggleExpenseMember = useCallback((userId: number) => {
    setExpenseMemberIds((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]));
  }, []);

  const submitExpense = useCallback(async () => {
    if (!expenseItems || expenseItems.length === 0 || submittingExpense) return;
    const parsedAmount = Number.parseFloat(expenseAmount.replace(',', '.'));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error(t('shopping.expense.invalidAmount'));
      return;
    }
    setSubmittingExpense(true);
    try {
      await transferShoppingToBudget(tripId, {
        item_ids: expenseItems.map((i) => i.id),
        name: expenseName.trim() || undefined,
        total_price: parsedAmount,
        currency: expenseCurrency.trim().toUpperCase() || undefined,
        category: expenseCategory,
        expense_date: expenseDate || null,
        payer_id: expensePayerId ?? undefined,
        member_ids: expenseMemberIds.length > 0 ? expenseMemberIds : undefined,
      });
      toast.success(t('shopping.expense.logged'));
      setExpenseItems(null);
    } catch {
      toast.error(t('shopping.expense.error'));
    } finally {
      setSubmittingExpense(false);
    }
  }, [
    expenseItems,
    submittingExpense,
    expenseAmount,
    transferShoppingToBudget,
    tripId,
    expenseName,
    expenseCurrency,
    expenseCategory,
    expenseDate,
    expensePayerId,
    expenseMemberIds,
    toast,
    t,
  ]);

  return {
    expenseItems,
    openExpenseForItems,
    closeExpense,
    expenseFormProps: {
      t,
      itemCount: expenseItems?.length ?? 0,
      name: expenseName,
      onNameChange: setExpenseName,
      amount: expenseAmount,
      onAmountChange: setExpenseAmount,
      currency: expenseCurrency,
      onCurrencyChange: setExpenseCurrency,
      category: expenseCategory,
      onCategoryChange: setExpenseCategory,
      date: expenseDate,
      onDateChange: setExpenseDate,
      payerId: expensePayerId,
      onPayerIdChange: setExpensePayerId,
      memberIds: expenseMemberIds,
      onToggleMember: toggleExpenseMember,
      tripMembers,
      submitting: submittingExpense,
      onCancel: closeExpense,
      onSubmit: () => void submitExpense(),
    },
  };
}

export function useShoppingList({ tripId, items, tripMembers = [], addItemSignal = 0 }: UseShoppingListOptions) {
  const { t } = useTranslation();
  const toast = useToast();
  const { offline: isOffline } = useNetworkMode();
  const trip = useTripStore((s) => s.trip);
  const updateShoppingItem = useTripStore((s) => s.updateShoppingItem);
  const deleteShoppingItem = useTripStore((s) => s.deleteShoppingItem);
  const toggleShoppingItem = useTripStore((s) => s.toggleShoppingItem);
  const clearCheckedShoppingItems = useTripStore((s) => s.clearCheckedShoppingItems);
  const currentUserId = useAuthStore((s) => s.user?.id) ?? null;
  const can = useCanDo();
  const budgetAddonOn = useTripAddonEnabled(tripId, 'budget');

  const canEdit = can('packing_edit', trip);
  const canLogExpense = canEdit && budgetAddonOn && can('budget_edit', trip) && !isOffline;

  const [filter, setFilter] = useState<ShoppingFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleCategory = useCallback((key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const counts = useMemo(() => shoppingCounts(items), [items]);
  const categories = useMemo(() => shoppingCategories(items), [items]);
  const groups = useMemo(() => groupShoppingItems(items, filter, categoryFilter), [items, filter, categoryFilter]);
  const unlinkedCheckedItems = useMemo(
    () => items.filter((i) => i.checked && i.budget_item_id == null && i.id > 0),
    [items]
  );
  const categoryChoices = useMemo(() => {
    const merged = new Set<string>(SHOPPING_PRESET_CATEGORIES);
    for (const c of categories) merged.add(c);
    return [...merged];
  }, [categories]);

  const itemModal = useShoppingItemModal(tripId, canEdit, addItemSignal, t, toast);
  const expense = useShoppingExpense({
    tripId,
    canLogExpense,
    tripCurrency: trip?.currency || 'EUR',
    currentUserId,
    tripMembers,
    t,
    toast,
  });

  const toggleItem = useCallback(
    (item: ShoppingItem) => {
      if (!canEdit) return;
      void toggleShoppingItem(tripId, item.id, !item.checked);
    },
    [canEdit, toggleShoppingItem, tripId]
  );

  const stepQuantity = useCallback(
    async (item: ShoppingItem, delta: number) => {
      if (!canEdit) return;
      const next = Math.max(1, Math.min(9999, item.quantity + delta));
      if (next === item.quantity) return;
      try {
        await updateShoppingItem(tripId, item.id, { quantity: next });
      } catch {
        toast.error(t('shopping.error.update'));
      }
    },
    [canEdit, updateShoppingItem, tripId, toast, t]
  );

  const removeItem = useCallback(
    async (id: number) => {
      if (!canEdit) return;
      try {
        await deleteShoppingItem(tripId, id);
      } catch {
        toast.error(t('shopping.error.delete'));
      }
    },
    [canEdit, deleteShoppingItem, tripId, toast, t]
  );

  const clearChecked = useCallback(async () => {
    if (!canEdit || counts.checked === 0) return;
    try {
      await clearCheckedShoppingItems(tripId);
    } catch {
      toast.error(t('shopping.error.clear'));
    }
  }, [canEdit, counts.checked, clearCheckedShoppingItems, tripId, toast, t]);

  return {
    t,
    canEdit,
    canLogExpense,
    isOffline,
    tripMembers,
    filter,
    setFilter,
    categoryFilter,
    setCategoryFilter,
    collapsed,
    toggleCategory,
    counts,
    categories,
    categoryChoices,
    groups,
    unlinkedCheckedItems,
    toggleItem,
    stepQuantity,
    removeItem,
    clearChecked,
    ...itemModal,
    ...expense,
  };
}
