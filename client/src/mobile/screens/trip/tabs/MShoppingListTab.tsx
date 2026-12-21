import { SHOPPING_PRESET_CATEGORIES } from '@trek/shared';
import { ChevronDown, ChevronRight, Minus, Plus, Receipt, ShoppingCart, Trash2 } from 'lucide-react';
import { katColor } from '../../../../components/Packing/packingListPanel.helpers';
import { ShoppingExpenseForm } from '../../../../components/Shopping/ShoppingExpenseForm';
import {
  SHOPPING_FILTERS,
  shoppingCategoryLabel,
  shoppingFilterLabel,
} from '../../../../components/Shopping/shoppingListModel';
import { useShoppingList } from '../../../../components/Shopping/useShoppingList';
import { selectionHaptic } from '../../../../native/haptics';
import MDancingTrek from '../../../components/MDancingTrek';
import MSheet from '../../../components/MSheet';
import MSwipeRow, { type SwipeAction } from '../../../components/MSwipeRow';
import type { TripPlanner } from '../MTripShell';
import {
  FIELD_CLS,
  FORM_LABEL_CLS,
  FORM_PAIR_CLS,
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
 * TabScroller wide="full", a top filter + add + progress card, collapsible
 * category cards in columns on wide viewports, swipe-to-delete rows, and
 * native MSheet modals for adding/editing items and logging expenses.
 */
export default function MShoppingListTab({ planner }: Readonly<{ planner: TripPlanner }>) {
  const s = useShoppingList({
    tripId: planner.tripId,
    items: planner.shoppingItems,
    tripMembers: planner.tripMembers,
  });
  const { t } = s;

  return (
    <TabScroller wide="full">
      {(s.counts.total > 0 || s.canEdit) && (
        <div className="rounded-2xl border border-m-rowbr bg-m-sheetop p-2.5">
          <div className="flex items-center gap-2">
            <div className="flex min-w-0 flex-1 gap-0.5 rounded-full bg-m-ic p-1 wide:max-w-[360px]">
              {SHOPPING_FILTERS.map((f) => {
                const active = s.filter === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => s.setFilter(f)}
                    aria-pressed={active}
                    className={`min-h-9 min-w-0 flex-1 rounded-full px-2 py-1 text-center text-caption font-semibold ${
                      active ? 'bg-m-act text-m-actfg' : 'text-m-ink'
                    }`}
                  >
                    {shoppingFilterLabel(f, t)}
                  </button>
                );
              })}
            </div>
            {s.canEdit && (
              <button
                type="button"
                onClick={() => s.openCreateModal()}
                aria-label={t('shopping.addItem')}
                className="grid size-11 flex-none place-items-center rounded-full bg-m-act text-m-actfg"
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

      {(s.unlinkedCheckedItems.length > 0 && s.canLogExpense) || (s.canEdit && s.counts.checked > 0) ? (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {s.canLogExpense && s.unlinkedCheckedItems.length > 0 && (
            <button
              type="button"
              onClick={() => s.openExpenseForItems(s.unlinkedCheckedItems)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-m-act px-3.5 py-1.5 text-caption font-semibold text-m-actfg"
            >
              <Receipt size={13} />
              <span>{t('shopping.logCheckedToCosts', { count: s.unlinkedCheckedItems.length })}</span>
            </button>
          )}
          {s.canEdit && s.counts.checked > 0 && (
            <button
              type="button"
              onClick={() => void s.clearChecked()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-m-rowbr bg-m-sheetop px-3.5 py-1.5 text-caption font-medium text-m-muted"
            >
              <Trash2 size={13} />
              <span>{t('shopping.clearChecked')}</span>
            </button>
          )}
        </div>
      ) : null}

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

      <MSheet open={s.expenseItems !== null} onClose={s.closeExpense} form ariaLabel={t('shopping.expense.modalTitle')}>
        <FormSheetHeader
          icon={Receipt}
          title={t('shopping.expense.modalTitle')}
          closeLabel={t('common.close')}
          onClose={s.closeExpense}
        />
        <FormSheetBody>{s.expenseItems && <ShoppingExpenseForm {...s.expenseFormProps} hideActions />}</FormSheetBody>
        <FormSheetFooter
          onCancel={s.closeExpense}
          cancelLabel={t('common.cancel')}
          onSubmit={s.expenseFormProps.onSubmit}
          submitLabel={t('shopping.expense.submit')}
          submitDisabled={s.expenseFormProps.submitting}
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

                  <button
                    type="button"
                    onClick={() => s.canEdit && s.openEditModal(item)}
                    disabled={!s.canEdit}
                    className="min-w-0 flex-1 text-start"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-body font-medium ${item.checked ? 'text-m-muted line-through' : 'text-m-ink'}`}
                      >
                        {item.name}
                      </span>
                      {item.budget_item_id != null && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success">
                          <Receipt size={10} />
                          {t('shopping.inBudget')}
                        </span>
                      )}
                    </div>
                    {item.note && <p className="m-0 truncate text-caption text-m-muted">{item.note}</p>}
                  </button>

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

  return (
    <MSheet
      open={s.itemModalOpen}
      onClose={s.closeItemModal}
      form
      ariaLabel={s.editingItem ? t('shopping.editItem') : t('shopping.addItem')}
    >
      <FormSheetHeader
        icon={ShoppingCart}
        title={s.editingItem ? t('shopping.editItem') : t('shopping.addItem')}
        closeLabel={t('common.close')}
        onClose={s.closeItemModal}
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

            <div className={FORM_PAIR_CLS}>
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

              <label className="block space-y-1.5">
                <span className={FORM_LABEL_CLS}>{t('shopping.categoryLabel')}</span>
                <input
                  type="text"
                  value={s.formCategory}
                  onChange={(e) => s.setFormCategory(e.target.value)}
                  placeholder={t('shopping.category.uncategorized')}
                  className={FIELD_CLS}
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SHOPPING_PRESET_CATEGORIES.map((cat) => {
                const selected = s.formCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => s.setFormCategory(selected ? '' : cat)}
                    className={`rounded-full px-3 py-1 text-caption font-semibold ${
                      selected ? 'bg-m-act text-m-actfg' : 'bg-m-ic text-m-ink'
                    }`}
                  >
                    {shoppingCategoryLabel(cat, t)}
                  </button>
                );
              })}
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
