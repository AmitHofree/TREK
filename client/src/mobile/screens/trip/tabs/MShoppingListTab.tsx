import { Minus, Pencil, Plus, Receipt, ShoppingCart, Trash2 } from 'lucide-react';
import { ShoppingExpenseForm } from '../../../../components/Shopping/ShoppingExpenseForm';
import {
  SHOPPING_FILTERS,
  shoppingCategoryLabel,
  shoppingFilterLabel,
} from '../../../../components/Shopping/shoppingListModel';
import { useShoppingList } from '../../../../components/Shopping/useShoppingList';
import { selectionHaptic } from '../../../../native/haptics';
import MSheet from '../../../components/MSheet';
import type { TripPlanner } from '../MTripShell';
import { FormSheetBody, FormSheetHeader } from '../sheets/PlSheetChrome';
import MChecklistCheck, { MChecklistProgress } from './MChecklistCheck';

/**
 * Mobile Shopping sub-tab under Lists, powered by the shared `useShoppingList`
 * hook and rendered with TREK's native phone sheet/checklist chrome.
 */
export default function MShoppingListTab({ planner }: Readonly<{ planner: TripPlanner }>) {
  const s = useShoppingList({
    tripId: planner.tripId,
    items: planner.shoppingItems,
    tripMembers: planner.tripMembers,
  });
  const { t } = s;

  return (
    <div className="flex flex-col gap-3 px-4 pb-24 pt-2">
      {/* Progress summary card */}
      {s.counts.total > 0 && (
        <div className="flex items-center gap-3 rounded-2xl border border-m-rowbr bg-m-sheetop px-3.5 py-3">
          <MChecklistProgress
            label={`${s.counts.checked}/${s.counts.total}`}
            done={s.counts.checked}
            total={s.counts.total}
          />
          {s.canLogExpense && s.unlinkedCheckedItems.length > 0 && (
            <button
              type="button"
              onClick={() => s.openExpenseForItems(s.unlinkedCheckedItems)}
              aria-label={t('shopping.logToCosts')}
              className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-m-act text-m-actfg"
            >
              <Receipt size={16} />
            </button>
          )}
          {s.canEdit && s.counts.checked > 0 && (
            <button
              type="button"
              onClick={() => void s.clearChecked()}
              aria-label={t('shopping.clearChecked')}
              className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-m-ic text-m-ink"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      )}

      {/* Quick-add bar */}
      {s.canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void s.handleQuickAdd();
          }}
          className="flex flex-col gap-2 rounded-2xl border border-m-rowbr bg-m-sheetop p-3"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={s.newName}
              onChange={(e) => s.setNewName(e.target.value)}
              placeholder={t('shopping.addPlaceholder')}
              aria-label={t('shopping.addPlaceholder')}
              className="min-w-0 flex-1 rounded-xl border border-m-rowbr bg-surface-input px-3 py-2 text-body text-m-ink placeholder:text-m-faint"
            />
            <button
              type="submit"
              disabled={s.adding || !s.newName.trim()}
              aria-label={t('shopping.addItem')}
              className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-m-act text-m-actfg disabled:opacity-50"
            >
              <Plus size={18} strokeWidth={2.5} />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={9999}
              value={s.newQuantity}
              onChange={(e) => s.setNewQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
              aria-label={t('shopping.quantity')}
              className="w-16 rounded-xl border border-m-rowbr bg-surface-input px-2 py-1.5 text-center text-caption text-m-ink"
            />
            <select
              value={s.newCategory}
              onChange={(e) => s.setNewCategory(e.target.value)}
              aria-label={t('shopping.categoryLabel')}
              className="min-w-0 flex-1 rounded-xl border border-m-rowbr bg-surface-input px-2.5 py-1.5 text-caption text-m-ink"
            >
              <option value="">{t('shopping.category.uncategorized')}</option>
              {s.categoryChoices.map((cat) => (
                <option key={cat} value={cat}>
                  {shoppingCategoryLabel(cat, t)}
                </option>
              ))}
            </select>
          </div>
        </form>
      )}

      {/* Filter track */}
      {s.counts.total > 0 && (
        <div className="flex items-center gap-1 rounded-full bg-m-ic p-1">
          {SHOPPING_FILTERS.map((f) => {
            const active = s.filter === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => s.setFilter(f)}
                aria-pressed={active}
                className={`flex-1 rounded-full py-1.5 text-caption font-semibold ${
                  active ? 'bg-m-act text-m-actfg' : 'text-m-ink'
                }`}
              >
                {shoppingFilterLabel(f, t)}
              </button>
            );
          })}
        </div>
      )}

      {/* Groups */}
      {s.groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
          <ShoppingCart size={32} className="text-m-faint" />
          <p className="text-body font-medium text-m-muted">
            {s.counts.total === 0 ? t('shopping.empty') : t('shopping.emptyFilter')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {s.groups.map((group) => (
            <section
              key={group.category ?? '__uncategorized'}
              className="overflow-hidden rounded-2xl border border-m-rowbr bg-m-sheetop"
            >
              <div className="flex items-center justify-between border-b border-m-rowbr px-3.5 py-2">
                <span className="text-caption font-semibold text-m-muted">
                  {shoppingCategoryLabel(group.category, t)}
                </span>
                <span className="text-caption text-m-faint">{group.items.length}</span>
              </div>
              <div className="divide-y divide-m-rowbr">
                {group.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-2.5 px-3.5 py-2.5">
                    <MChecklistCheck
                      checked={item.checked}
                      disabled={!s.canEdit}
                      label={item.name}
                      onToggle={() => {
                        selectionHaptic();
                        s.toggleItem(item);
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-body font-medium ${
                            item.checked ? 'text-m-faint line-through' : 'text-m-ink'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.budget_item_id != null && (
                          <span className="rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success">
                            {t('shopping.inBudget')}
                          </span>
                        )}
                      </div>
                      {item.note && <p className="truncate text-caption text-m-muted">{item.note}</p>}
                    </div>

                    <div className="flex items-center gap-0.5 rounded-full bg-m-ic px-1 py-0.5">
                      {s.canEdit && (
                        <button
                          type="button"
                          onClick={() => void s.stepQuantity(item, -1)}
                          disabled={item.quantity <= 1}
                          aria-label={t('shopping.decreaseQuantity')}
                          className="p-1 text-m-muted disabled:opacity-40"
                        >
                          <Minus size={12} />
                        </button>
                      )}
                      <span className="min-w-5 text-center text-caption font-semibold text-m-ink">{item.quantity}</span>
                      {s.canEdit && (
                        <button
                          type="button"
                          onClick={() => void s.stepQuantity(item, 1)}
                          aria-label={t('shopping.increaseQuantity')}
                          className="p-1 text-m-muted"
                        >
                          <Plus size={12} />
                        </button>
                      )}
                    </div>

                    {s.canLogExpense && item.budget_item_id == null && item.id > 0 && (
                      <button
                        type="button"
                        onClick={() => s.openExpenseForItems([item])}
                        aria-label={t('shopping.logToCosts')}
                        className="p-1.5 text-m-muted"
                      >
                        <Receipt size={15} />
                      </button>
                    )}

                    {s.canEdit && (
                      <button
                        type="button"
                        onClick={() => s.startEdit(item)}
                        aria-label={t('common.edit')}
                        className="p-1.5 text-m-muted"
                      >
                        <Pencil size={15} />
                      </button>
                    )}

                    {s.canEdit && (
                      <button
                        type="button"
                        onClick={() => void s.removeItem(item.id)}
                        aria-label={t('common.delete')}
                        className="p-1.5 text-m-muted"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Edit sheet */}
      <MSheet open={s.editingItem !== null} onClose={s.cancelEdit} ariaLabel={t('shopping.editItem')}>
        <FormSheetHeader title={t('shopping.editItem')} closeLabel={t('common.close')} onClose={s.cancelEdit} />
        <FormSheetBody>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void s.saveEdit();
            }}
            className="flex flex-col gap-3"
          >
            <label className="flex flex-col gap-1">
              <span className="text-caption font-medium text-m-muted">{t('shopping.itemName')}</span>
              <input
                type="text"
                value={s.editName}
                onChange={(e) => s.setEditName(e.target.value)}
                className="rounded-xl border border-m-rowbr bg-surface-input px-3 py-2 text-body text-m-ink"
                required
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-caption font-medium text-m-muted">{t('shopping.quantity')}</span>
                <input
                  type="number"
                  min={1}
                  max={9999}
                  value={s.editQuantity}
                  onChange={(e) => s.setEditQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                  className="rounded-xl border border-m-rowbr bg-surface-input px-3 py-2 text-body text-m-ink"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-caption font-medium text-m-muted">{t('shopping.categoryLabel')}</span>
                <input
                  type="text"
                  value={s.editCategory}
                  onChange={(e) => s.setEditCategory(e.target.value)}
                  className="rounded-xl border border-m-rowbr bg-surface-input px-3 py-2 text-body text-m-ink"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-caption font-medium text-m-muted">{t('shopping.noteLabel')}</span>
              <input
                type="text"
                value={s.editNote}
                onChange={(e) => s.setEditNote(e.target.value)}
                className="rounded-xl border border-m-rowbr bg-surface-input px-3 py-2 text-body text-m-ink"
              />
            </label>
            <button
              type="submit"
              disabled={s.savingEdit || !s.editName.trim()}
              className="mt-2 rounded-full bg-m-act py-2.5 text-control font-semibold text-m-actfg disabled:opacity-50"
            >
              {t('common.save')}
            </button>
          </form>
        </FormSheetBody>
      </MSheet>

      {/* Log expense sheet */}
      <MSheet open={s.expenseItems !== null} onClose={s.closeExpense} ariaLabel={t('shopping.expense.modalTitle')}>
        <FormSheetHeader
          title={t('shopping.expense.modalTitle')}
          closeLabel={t('common.close')}
          onClose={s.closeExpense}
        />
        <FormSheetBody>{s.expenseItems && <ShoppingExpenseForm {...s.expenseFormProps} />}</FormSheetBody>
      </MSheet>
    </div>
  );
}
