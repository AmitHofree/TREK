import {
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Minus,
  MoreHorizontal,
  Plus,
  Receipt,
  ShoppingCart,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useState } from 'react';
import { katColor } from '../../../../components/Packing/packingListPanel.helpers';
import { ShoppingExpenseForm } from '../../../../components/Shopping/ShoppingExpenseForm';
import { shoppingCategoryLabel } from '../../../../components/Shopping/shoppingListModel';
import { useShoppingList } from '../../../../components/Shopping/useShoppingList';
import { focusRevealedEditor } from '../../../../components/shared/dialogFocus';
import { selectionHaptic } from '../../../../native/haptics';
import MDancingTrek from '../../../components/MDancingTrek';
import MSheet from '../../../components/MSheet';
import MSwipeRow, { type SwipeAction } from '../../../components/MSwipeRow';
import type { TripPlanner } from '../MTripShell';
import {
  FIELD_CLS,
  FORM_LABEL_CLS,
  FormSheetBody,
  FormSheetFooter,
  FormSheetHeader,
  FormSheetSection,
} from '../sheets/PlSheetChrome';
import MChecklistCheck, { MChecklistProgress } from './MChecklistCheck';
import { TabScroller } from './tabChrome';

type ShoppingState = ReturnType<typeof useShoppingList>;

/**
 * Mobile Shopping sub-tab under Lists, matching MPackingListTab / MTodoListTab:
 * TabScroller wide="full", a top Hide-bought + Add + overflow + progress card,
 * collapsible category cards in columns on wide viewports, swipe-to-delete rows,
 * and native MSheet modals for adding/editing items and logging/editing expenses.
 */
export default function MShoppingListTab({ planner }: Readonly<{ planner: TripPlanner }>) {
  const s = useShoppingList({
    tripId: planner.tripId,
    items: planner.shoppingItems,
    tripMembers: planner.tripMembers,
  });
  const { t } = s;
  const [actionsOpen, setActionsOpen] = useState(false);

  return (
    <TabScroller wide="full">
      {(s.counts.total > 0 || s.canEdit) && (
        <div className="rounded-2xl border border-m-rowbr bg-m-sheetop p-2.5">
          <div className="flex items-center gap-2">
            {s.counts.total > 0 && (
              <button
                type="button"
                onClick={s.toggleHideBought}
                aria-pressed={s.hideBought}
                className={`inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-caption font-semibold ${
                  s.hideBought ? 'bg-m-act text-m-actfg' : 'bg-m-ic text-m-ink'
                }`}
              >
                {s.hideBought ? <EyeOff size={14} /> : <Eye size={14} />}
                <span>{t('shopping.hideBought')}</span>
              </button>
            )}
            {s.canEdit && s.counts.checked > 0 && (
              <button
                type="button"
                onClick={() => setActionsOpen(true)}
                aria-label={t('common.showMore')}
                aria-haspopup="dialog"
                className="grid size-11 flex-none place-items-center rounded-full bg-m-ic text-m-ink"
              >
                <MoreHorizontal size={17} aria-hidden="true" />
              </button>
            )}
            {s.canEdit && (
              <button
                type="button"
                onClick={() => s.openCreateModal()}
                aria-label={t('shopping.addItem')}
                className="ms-auto grid size-11 flex-none place-items-center rounded-full bg-m-act text-m-actfg"
              >
                <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
              </button>
            )}
          </div>

          {s.counts.total > 0 && (
            <div className="mx-1.5 mt-3 border-t border-m-rowbr pb-1 pt-3">
              <MChecklistProgress
                label={`${s.counts.checked}/${s.counts.total}`}
                done={s.counts.checked}
                total={s.counts.total}
              />
            </div>
          )}
        </div>
      )}

      {s.canLogExpense && s.unlinkedCheckedItems.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => s.openExpenseForItems(s.unlinkedCheckedItems)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-m-act px-3.5 py-1.5 text-caption font-semibold text-m-actfg"
          >
            <Receipt size={13} />
            <span>{t('shopping.logCheckedToCosts', { count: s.unlinkedCheckedItems.length })}</span>
          </button>
        </div>
      )}

      {s.counts.total === 0 ? (
        <div className="flex min-h-[44dvh] flex-col items-center justify-center px-4 py-8 text-center">
          <MDancingTrek scene="packing" className="mb-2" />
          <p className="text-body font-medium text-m-muted">{t('shopping.empty')}</p>
          {s.canEdit && (
            <button
              type="button"
              onClick={() => s.openCreateModal()}
              aria-haspopup="dialog"
              className="mt-4 flex min-h-11 items-center gap-2 rounded-full bg-m-act px-4 text-body font-semibold text-m-actfg"
            >
              <Plus size={17} aria-hidden="true" />
              {t('shopping.addItem')}
            </button>
          )}
        </div>
      ) : s.groups.length === 0 ? (
        <div className="px-5 py-8 text-center text-body text-m-muted">
          <p>{t('shopping.emptyFilter')}</p>
        </div>
      ) : (
        <div className="mt-2.5 space-y-2.5 wide:columns-[300px] wide:gap-3">
          {s.groups.map((group) => (
            <MShoppingCategoryCard key={group.category ?? '__uncategorized'} group={group} s={s} />
          ))}
        </div>
      )}

      <MShoppingItemSheet s={s} />

      {/* Overflow menu sheet for Clear bought */}
      <MSheet open={actionsOpen} onClose={() => setActionsOpen(false)} ariaLabel={t('common.showMore')}>
        <FormSheetHeader
          title={t('todo.subtab.shopping')}
          closeLabel={t('common.close')}
          onClose={() => setActionsOpen(false)}
        />
        <FormSheetBody>
          <button
            type="button"
            onClick={() => {
              setActionsOpen(false);
              void s.clearChecked();
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl bg-danger-soft px-3.5 text-body font-semibold text-danger"
          >
            <Trash2 size={16} />
            <span>{t('shopping.clearChecked')}</span>
          </button>
        </FormSheetBody>
      </MSheet>

      {/* Log / Edit expense sheet */}
      <MSheet
        open={s.expenseModalOpen}
        onClose={s.closeExpense}
        form
        ariaLabel={s.editingBudgetItem ? t('shopping.expense.editTitle') : t('shopping.expense.modalTitle')}
      >
        <FormSheetHeader
          icon={Receipt}
          title={s.editingBudgetItem ? t('shopping.expense.editTitle') : t('shopping.expense.modalTitle')}
          closeLabel={t('common.close')}
          onClose={s.closeExpense}
        />
        <FormSheetBody>
          {s.expenseModalOpen && <ShoppingExpenseForm {...s.expenseFormProps} hideActions />}
        </FormSheetBody>
        <FormSheetFooter
          onCancel={s.closeExpense}
          cancelLabel={t('common.cancel')}
          onSubmit={s.expenseFormProps.onSubmit}
          submitLabel={s.editingBudgetItem ? t('common.save') : t('shopping.expense.submit')}
          submitDisabled={s.expenseFormProps.submitting}
          onDelete={s.editingBudgetItem ? () => void s.deleteEditingExpense() : undefined}
          deleteLabel={t('shopping.expense.delete')}
        />
      </MSheet>
    </TabScroller>
  );
}

function MShoppingCategoryCard({ group, s }: Readonly<{ group: ShoppingState['groups'][number]; s: ShoppingState }>) {
  const { t } = s;
  const key = group.category ?? '__uncategorized';
  const open = !s.collapsed[key];
  const doneCount = group.items.filter((i) => i.checked).length;

  return (
    <section className="break-inside-avoid overflow-hidden rounded-2xl border border-m-rowbr bg-m-sheetop">
      <div className="flex items-center gap-2 border-b border-m-rowbr bg-m-ic px-3.5 py-2.5">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ background: katColor(key, s.categories) }}
        />
        <button
          type="button"
          onClick={() => s.toggleCategory(key)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-start"
        >
          <span className="truncate text-body font-semibold text-m-ink">
            {shoppingCategoryLabel(group.category, t)}
          </span>
          <span className="rounded-full bg-m-sheetop px-2 py-0.5 text-caption font-semibold tabular-nums text-m-muted">
            {doneCount}/{group.items.length}
          </span>
        </button>
        {s.canEdit && (
          <button
            type="button"
            onClick={() => s.openCreateModal(group.category)}
            aria-label={t('shopping.addItem')}
            className="grid size-8 flex-none place-items-center rounded-full text-m-muted"
          >
            <Plus size={15} strokeWidth={2.4} />
          </button>
        )}
        <button
          type="button"
          onClick={() => s.toggleCategory(key)}
          aria-label={shoppingCategoryLabel(group.category, t)}
          className="grid size-8 flex-none place-items-center rounded-full text-m-muted"
        >
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </button>
      </div>

      {open && (
        <div className="divide-y divide-m-rowbr">
          {group.items.map((item) => {
            const linkedBudget = item.budget_item_id != null ? s.budgetById.get(item.budget_item_id) : undefined;
            const trailing: SwipeAction[] = s.canEdit
              ? [
                  {
                    label: t('common.delete'),
                    icon: Trash2,
                    tone: 'danger',
                    onAction: () => void s.removeItem(item.id),
                  },
                ]
              : [];
            return (
              <MSwipeRow key={item.id} trailing={trailing} inset={4} disabled={!s.canEdit}>
                <div className="flex items-center gap-2.5 bg-m-sheetop px-3.5 py-2.5">
                  <MChecklistCheck
                    checked={item.checked}
                    disabled={!s.canEdit}
                    label={item.checked ? t('shopping.markUnchecked') : t('shopping.markChecked')}
                    onToggle={() => {
                      selectionHaptic();
                      s.toggleItem(item);
                    }}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => s.canEdit && s.openEditModal(item)}
                        disabled={!s.canEdit}
                        className={`text-start text-body font-medium ${
                          item.checked ? 'text-m-muted line-through' : 'text-m-ink'
                        }`}
                      >
                        {item.name}
                      </button>
                      {item.budget_item_id != null &&
                        (s.canLogExpense && linkedBudget ? (
                          <button
                            type="button"
                            onClick={() => s.openEditExpense(linkedBudget, item)}
                            className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success"
                          >
                            <Receipt size={10} />
                            {t('shopping.inBudget')}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success">
                            <Receipt size={10} />
                            {t('shopping.inBudget')}
                          </span>
                        ))}
                    </div>
                    {item.note && <p className="m-0 truncate text-caption text-m-muted">{item.note}</p>}
                  </div>

                  {s.canEdit ? (
                    <div className="flex flex-none items-center gap-0.5 rounded-full bg-m-ic px-1 py-0.5">
                      <button
                        type="button"
                        onClick={() => void s.stepQuantity(item, -1)}
                        disabled={item.quantity <= 1}
                        aria-label={t('shopping.decreaseQuantity')}
                        className="grid size-6 place-items-center rounded-full text-m-muted disabled:opacity-35"
                      >
                        <Minus size={11} />
                      </button>
                      <span className="min-w-5 text-center text-caption font-semibold tabular-nums text-m-ink">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => void s.stepQuantity(item, 1)}
                        aria-label={t('shopping.increaseQuantity')}
                        className="grid size-6 place-items-center rounded-full text-m-muted"
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  ) : (
                    item.quantity > 1 && (
                      <span className="flex-none text-caption font-medium tabular-nums text-m-muted">
                        ×{item.quantity}
                      </span>
                    )
                  )}

                  {s.canLogExpense && item.budget_item_id == null && item.id > 0 && (
                    <button
                      type="button"
                      onClick={() => s.openExpenseForItems([item])}
                      aria-label={t('shopping.logToCosts')}
                      className="grid size-8 flex-none place-items-center rounded-full text-m-muted"
                    >
                      <Receipt size={15} />
                    </button>
                  )}
                </div>
              </MSwipeRow>
            );
          })}
        </div>
      )}
    </section>
  );
}

function MShoppingItemSheet({ s }: Readonly<{ s: ShoppingState }>) {
  const { t } = s;
  const [addingCategory, setAddingCategory] = useState(false);
  const [categoryDraft, setCategoryDraft] = useState('');
  const linkedBudget =
    s.editingItem?.budget_item_id != null ? s.budgetById.get(s.editingItem.budget_item_id) : undefined;
  const trimmedCat = s.formCategory.trim();

  const confirmCategory = () => {
    const trimmed = categoryDraft.trim();
    if (trimmed) s.setFormCategory(trimmed);
    setCategoryDraft('');
    setAddingCategory(false);
  };

  const pillCls = (active: boolean) =>
    `flex min-h-10 items-center gap-1.5 rounded-full border border-transparent px-3 py-1.5 text-caption font-semibold ${
      active ? 'bg-m-act text-m-actfg' : 'border-m-rowbr bg-m-sheetop text-m-ink'
    }`;

  return (
    <MSheet
      open={s.itemModalOpen}
      onClose={() => {
        setAddingCategory(false);
        setCategoryDraft('');
        s.closeItemModal();
      }}
      form
      ariaLabel={s.editingItem ? t('shopping.editItem') : t('shopping.addItem')}
    >
      <FormSheetHeader
        icon={ShoppingCart}
        title={s.editingItem ? t('shopping.editItem') : t('shopping.addItem')}
        closeLabel={t('common.close')}
        onClose={() => {
          setAddingCategory(false);
          setCategoryDraft('');
          s.closeItemModal();
        }}
      />
      <FormSheetBody>
        <FormSheetSection>
          <div className="space-y-3">
            <label className="block space-y-1.5">
              <span className={FORM_LABEL_CLS}>{t('shopping.itemName')}</span>
              <input
                type="text"
                value={s.formName}
                onChange={(e) => s.setFormName(e.target.value)}
                placeholder={t('shopping.addPlaceholder')}
                className={FIELD_CLS}
                required
              />
            </label>

            <label className="block space-y-1.5">
              <span className={FORM_LABEL_CLS}>{t('shopping.quantity')}</span>
              <input
                type="number"
                min={1}
                max={9999}
                value={s.formQuantity}
                onChange={(e) => s.setFormQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                className={FIELD_CLS}
              />
            </label>

            <div className="space-y-1.5">
              <span className={FORM_LABEL_CLS}>{t('shopping.categoryLabel')}</span>
              <div className="flex flex-wrap gap-[6px]">
                <button type="button" onClick={() => s.setFormCategory('')} className={pillCls(trimmedCat === '')}>
                  {t('shopping.category.uncategorized')}
                </button>
                {s.categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => s.setFormCategory(cat)}
                    className={pillCls(trimmedCat === cat)}
                  >
                    {shoppingCategoryLabel(cat, t)}
                  </button>
                ))}
                {trimmedCat && !s.categories.includes(trimmedCat) && (
                  <span className={pillCls(true)}>{shoppingCategoryLabel(trimmedCat, t)}</span>
                )}
                {!addingCategory ? (
                  <button type="button" onClick={() => setAddingCategory(true)} className={pillCls(false)}>
                    <Plus size={12} strokeWidth={2.2} />
                    {t('shopping.addCategory')}
                  </button>
                ) : (
                  <div className="mt-1 flex w-full items-center gap-2">
                    <input
                      type="text"
                      ref={focusRevealedEditor}
                      value={categoryDraft}
                      onChange={(e) => setCategoryDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          confirmCategory();
                        }
                        if (e.key === 'Escape') {
                          setAddingCategory(false);
                          setCategoryDraft('');
                        }
                      }}
                      placeholder={t('shopping.newCategoryPlaceholder')}
                      className={`${FIELD_CLS} flex-1`}
                    />
                    <button
                      type="button"
                      onClick={confirmCategory}
                      disabled={!categoryDraft.trim()}
                      aria-label={t('common.add')}
                      className="flex h-10 w-10 flex-none items-center justify-center rounded-[12px] bg-m-act text-m-actfg disabled:opacity-40"
                    >
                      <Check size={15} strokeWidth={2.4} />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <label className="block space-y-1.5">
              <span className={FORM_LABEL_CLS}>{t('shopping.noteLabel')}</span>
              <input
                type="text"
                value={s.formNote}
                onChange={(e) => s.setFormNote(e.target.value)}
                placeholder={t('shopping.notePlaceholder')}
                className={FIELD_CLS}
              />
            </label>

            {s.editingItem && s.editingItem.budget_item_id != null && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-m-rowbr bg-m-ic px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Receipt size={14} className="shrink-0 text-success" />
                  <span className="truncate text-caption font-medium text-m-ink">
                    {linkedBudget
                      ? `${linkedBudget.name} · ${linkedBudget.total_price}${linkedBudget.currency ? ` ${linkedBudget.currency}` : ''}`
                      : t('shopping.inBudget')}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {s.canLogExpense && linkedBudget && (
                    <button
                      type="button"
                      onClick={() => {
                        const source = s.editingItem;
                        s.closeItemModal();
                        s.openEditExpense(linkedBudget, source ?? undefined);
                      }}
                      className="rounded-lg bg-m-sheetop px-2.5 py-1 text-caption font-semibold text-m-ink"
                    >
                      {t('common.edit')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const target = s.editingItem;
                      if (target) {
                        s.closeItemModal();
                        void s.unlinkItemFromExpense(target);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-m-sheetop px-2.5 py-1 text-caption font-semibold text-danger"
                  >
                    <Unlink size={12} />
                    {t('shopping.expense.unlink')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </FormSheetSection>
      </FormSheetBody>
      <FormSheetFooter
        onCancel={s.closeItemModal}
        cancelLabel={t('common.cancel')}
        onSubmit={() => void s.saveItemModal()}
        submitLabel={s.editingItem ? t('common.save') : t('shopping.addItem')}
        submitDisabled={s.savingItem || !s.formName.trim()}
        onDelete={s.editingItem ? () => void s.deleteEditingItem() : undefined}
        deleteLabel={t('common.delete')}
      />
    </MSheet>
  );
}
