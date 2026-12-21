import { COST_CATEGORIES, type CostCategory, type ShoppingItem } from '@trek/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNetworkMode } from '../../hooks/useNetworkMode';
import { useTranslation } from '../../i18n';
import { useAuthStore } from '../../store/authStore';
import { useCanDo } from '../../store/permissionsStore';
import { useTripAddonEnabled } from '../../store/tripAddonsStore';
import { useTripStore } from '../../store/tripStore';
import type { BudgetItem, TripMember } from '../../types';
import { useToast } from '../shared/Toast';
import {
  defaultCostCategoryForItems,
  defaultExpenseNameForItems,
  groupShoppingItems,
  shoppingCategories,
  shoppingCounts,
  todayIsoDate,
} from './shoppingListModel';

export interface UseShoppingListOptions {
  tripId: number;
  items: ShoppingItem[];
  tripMembers?: TripMember[];
  /** Incremented by the Lists header bar's primary Add button to open the item modal. */
  addItemSignal?: number;
}

const COST_CATEGORY_SET = new Set<string>(COST_CATEGORIES);

function toCostCategory(value: string | undefined): CostCategory {
  return value && COST_CATEGORY_SET.has(value) ? (value as CostCategory) : 'groceries';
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

function useExpenseFormFields(tripCurrency: string, currentUserId: number | null) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(tripCurrency);
  const [category, setCategory] = useState<CostCategory>('groceries');
  const [date, setDate] = useState(todayIsoDate);
  const [payerId, setPayerId] = useState<number | null>(currentUserId);
  const [memberIds, setMemberIds] = useState<number[]>([]);

  const toggleMember = useCallback((userId: number) => {
    setMemberIds((prev) => (prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]));
  }, []);

  return {
    name,
    setName,
    amount,
    setAmount,
    currency,
    setCurrency,
    category,
    setCategory,
    date,
    setDate,
    payerId,
    setPayerId,
    memberIds,
    setMemberIds,
    toggleMember,
  };
}

function useExpenseMutations(opts: {
  tripId: number;
  editingBudgetItem: BudgetItem | null;
  expenseItems: ShoppingItem[] | null;
  expenseSourceItem: ShoppingItem | null;
  fields: ReturnType<typeof useExpenseFormFields>;
  closeExpense: () => void;
  t: ReturnType<typeof useTranslation>['t'];
  toast: ReturnType<typeof useToast>;
}) {
  const { tripId, editingBudgetItem, expenseItems, expenseSourceItem, fields, closeExpense, t, toast } = opts;
  const transferShoppingToBudget = useTripStore((s) => s.transferShoppingToBudget);
  const updateBudgetItem = useTripStore((s) => s.updateBudgetItem);
  const deleteBudgetItem = useTripStore((s) => s.deleteBudgetItem);
  const updateShoppingItem = useTripStore((s) => s.updateShoppingItem);
  const [submitting, setSubmitting] = useState(false);

  const submitExpense = useCallback(async () => {
    if (submitting || (!editingBudgetItem && (!expenseItems || expenseItems.length === 0))) return;
    const parsedAmount = Number.parseFloat(fields.amount.replace(',', '.'));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error(t('shopping.expense.invalidAmount'));
      return;
    }
    setSubmitting(true);
    try {
      const currency = fields.currency.trim().toUpperCase() || undefined;
      if (editingBudgetItem) {
        await updateBudgetItem(tripId, editingBudgetItem.id, {
          name: fields.name.trim() || editingBudgetItem.name,
          total_price: parsedAmount,
          currency: currency ?? null,
          category: fields.category,
          expense_date: fields.date || null,
          payers: fields.payerId ? [{ user_id: fields.payerId, amount: parsedAmount }] : undefined,
          member_ids: fields.memberIds.length > 0 ? fields.memberIds : undefined,
        });
        toast.success(t('shopping.expense.updated'));
      } else if (expenseItems) {
        await transferShoppingToBudget(tripId, {
          item_ids: expenseItems.map((i) => i.id),
          name: fields.name.trim() || undefined,
          total_price: parsedAmount,
          currency,
          category: fields.category,
          expense_date: fields.date || null,
          payer_id: fields.payerId ?? undefined,
          member_ids: fields.memberIds.length > 0 ? fields.memberIds : undefined,
        });
        toast.success(t('shopping.expense.logged'));
      }
      closeExpense();
    } catch {
      toast.error(t('shopping.expense.error'));
    } finally {
      setSubmitting(false);
    }
  }, [
    submitting,
    editingBudgetItem,
    expenseItems,
    fields,
    updateBudgetItem,
    transferShoppingToBudget,
    tripId,
    closeExpense,
    toast,
    t,
  ]);

  const deleteEditingExpense = useCallback(async () => {
    if (!editingBudgetItem || submitting) return;
    setSubmitting(true);
    try {
      await deleteBudgetItem(tripId, editingBudgetItem.id);
      toast.success(t('shopping.expense.deleted'));
      closeExpense();
    } catch {
      toast.error(t('shopping.expense.error'));
    } finally {
      setSubmitting(false);
    }
  }, [editingBudgetItem, submitting, deleteBudgetItem, tripId, closeExpense, toast, t]);

  const unlinkItemFromExpense = useCallback(
    async (item: ShoppingItem) => {
      if (item.budget_item_id == null) return;
      try {
        await updateShoppingItem(tripId, item.id, { budget_item_id: null });
        toast.success(t('shopping.expense.unlinked'));
        if (expenseSourceItem?.id === item.id) closeExpense();
      } catch {
        toast.error(t('shopping.error.update'));
      }
    },
    [tripId, updateShoppingItem, expenseSourceItem, closeExpense, toast, t]
  );

  return { submitting, submitExpense, deleteEditingExpense, unlinkItemFromExpense };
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
  const [expenseItems, setExpenseItems] = useState<ShoppingItem[] | null>(null);
  const [editingBudgetItem, setEditingBudgetItem] = useState<BudgetItem | null>(null);
  const [expenseSourceItem, setExpenseSourceItem] = useState<ShoppingItem | null>(null);
  const fields = useExpenseFormFields(tripCurrency, currentUserId);

  const openExpenseForItems = useCallback(
    (targetItems: ShoppingItem[]) => {
      const valid = targetItems.filter((i) => i.id > 0);
      if (valid.length === 0 || !canLogExpense) return;
      const allIds = tripMembers.map((m) => m.id);
      const defaultPayer =
        currentUserId && (allIds.length === 0 || allIds.includes(currentUserId)) ? currentUserId : (allIds[0] ?? null);
      setEditingBudgetItem(null);
      setExpenseSourceItem(null);
      setExpenseItems(valid);
      fields.setName(defaultExpenseNameForItems(valid));
      fields.setAmount('');
      fields.setCurrency(tripCurrency);
      fields.setCategory(defaultCostCategoryForItems(valid));
      fields.setDate(todayIsoDate());
      fields.setPayerId(defaultPayer);
      fields.setMemberIds(allIds.length > 0 ? allIds : defaultPayer ? [defaultPayer] : []);
    },
    [canLogExpense, tripMembers, currentUserId, tripCurrency, fields]
  );

  const openEditExpense = useCallback(
    (budgetItem: BudgetItem, sourceItem?: ShoppingItem) => {
      if (!canLogExpense) return;
      const payer = budgetItem.payers?.[0]?.user_id ?? budgetItem.paid_by_user_id ?? currentUserId;
      const members = budgetItem.members?.map((m) => m.user_id) ?? tripMembers.map((m) => m.id);
      setExpenseItems(null);
      setEditingBudgetItem(budgetItem);
      setExpenseSourceItem(sourceItem ?? null);
      fields.setName(budgetItem.name);
      fields.setAmount(String(budgetItem.total_price));
      fields.setCurrency(budgetItem.currency || tripCurrency);
      fields.setCategory(toCostCategory(budgetItem.category));
      fields.setDate(budgetItem.expense_date || '');
      fields.setPayerId(payer);
      fields.setMemberIds(members);
    },
    [canLogExpense, currentUserId, tripMembers, tripCurrency, fields]
  );

  const closeExpense = useCallback(() => {
    setExpenseItems(null);
    setEditingBudgetItem(null);
    setExpenseSourceItem(null);
  }, []);

  const { submitting, submitExpense, deleteEditingExpense, unlinkItemFromExpense } = useExpenseMutations({
    tripId,
    editingBudgetItem,
    expenseItems,
    expenseSourceItem,
    fields,
    closeExpense,
    t,
    toast,
  });

  const expenseModalOpen = expenseItems !== null || editingBudgetItem !== null;

  return {
    expenseModalOpen,
    expenseItems,
    editingBudgetItem,
    expenseSourceItem,
    openExpenseForItems,
    openEditExpense,
    closeExpense,
    deleteEditingExpense,
    unlinkItemFromExpense,
    expenseFormProps: {
      t,
      itemCount: editingBudgetItem ? 0 : (expenseItems?.length ?? 0),
      name: fields.name,
      onNameChange: fields.setName,
      amount: fields.amount,
      onAmountChange: fields.setAmount,
      currency: fields.currency,
      onCurrencyChange: fields.setCurrency,
      category: fields.category,
      onCategoryChange: fields.setCategory,
      date: fields.date,
      onDateChange: fields.setDate,
      payerId: fields.payerId,
      onPayerIdChange: fields.setPayerId,
      memberIds: fields.memberIds,
      onToggleMember: fields.toggleMember,
      tripMembers,
      submitting,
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
  const budgetItems = useTripStore((s) => s.budgetItems);
  const updateShoppingItem = useTripStore((s) => s.updateShoppingItem);
  const deleteShoppingItem = useTripStore((s) => s.deleteShoppingItem);
  const toggleShoppingItem = useTripStore((s) => s.toggleShoppingItem);
  const clearCheckedShoppingItems = useTripStore((s) => s.clearCheckedShoppingItems);
  const currentUserId = useAuthStore((s) => s.user?.id) ?? null;
  const can = useCanDo();
  const budgetAddonOn = useTripAddonEnabled(tripId, 'budget');

  const canEdit = can('packing_edit', trip);
  const canLogExpense = canEdit && budgetAddonOn && can('budget_edit', trip) && !isOffline;

  const [hideBought, setHideBought] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleHideBought = useCallback(() => setHideBought((v) => !v), []);
  const toggleCategory = useCallback((key: string) => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const counts = useMemo(() => shoppingCounts(items), [items]);
  const categories = useMemo(() => shoppingCategories(items), [items]);
  const groups = useMemo(
    () => groupShoppingItems(items, hideBought, categoryFilter),
    [items, hideBought, categoryFilter]
  );
  const unlinkedCheckedItems = useMemo(
    () => items.filter((i) => i.checked && i.budget_item_id == null && i.id > 0),
    [items]
  );
  const budgetById = useMemo(() => new Map(budgetItems.map((b) => [b.id, b])), [budgetItems]);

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
    hideBought,
    toggleHideBought,
    categoryFilter,
    setCategoryFilter,
    collapsed,
    toggleCategory,
    counts,
    categories,
    groups,
    unlinkedCheckedItems,
    budgetById,
    toggleItem,
    stepQuantity,
    removeItem,
    clearChecked,
    ...itemModal,
    ...expense,
  };
}
