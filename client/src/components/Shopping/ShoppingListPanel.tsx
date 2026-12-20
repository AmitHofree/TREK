import { Check, Minus, Pencil, Plus, Receipt, ShoppingCart, Trash2, X } from 'lucide-react';
import type { ShoppingItem, TripMember } from '../../types';
import { ShoppingExpenseForm } from './ShoppingExpenseForm';
import { SHOPPING_FILTERS, shoppingCategoryLabel, shoppingFilterLabel } from './shoppingListModel';
import { useShoppingList } from './useShoppingList';

export interface ShoppingListPanelProps {
  tripId: number;
  items: ShoppingItem[];
  tripMembers?: TripMember[];
}

export default function ShoppingListPanel({ tripId, items, tripMembers = [] }: Readonly<ShoppingListPanelProps>) {
  const s = useShoppingList({ tripId, items, tripMembers });
  const { t } = s;

  const pct = s.counts.total > 0 ? Math.round((s.counts.checked / s.counts.total) * 100) : 0;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-4 pb-8">
      {/* Quick-add bar */}
      {s.canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void s.handleQuickAdd();
          }}
          className="flex flex-col gap-2 rounded-2xl border border-edge-faint bg-surface-card p-3 shadow-card"
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={s.newName}
              onChange={(e) => s.setNewName(e.target.value)}
              placeholder={t('shopping.addPlaceholder')}
              aria-label={t('shopping.addPlaceholder')}
              className="min-w-48 flex-1 rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content placeholder:text-content-faint focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <input
              type="number"
              min={1}
              max={9999}
              value={s.newQuantity}
              onChange={(e) => s.setNewQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
              aria-label={t('shopping.quantity')}
              className="w-20 rounded-xl border border-edge bg-surface-input px-3 py-2 text-center text-body text-content focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <select
              value={s.newCategory}
              onChange={(e) => s.setNewCategory(e.target.value)}
              aria-label={t('shopping.categoryLabel')}
              className="rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <option value="">{t('shopping.category.uncategorized')}</option>
              {s.categoryChoices.map((cat) => (
                <option key={cat} value={cat}>
                  {shoppingCategoryLabel(cat, t)}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={s.adding || !s.newName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-control font-medium text-accent-text hover:opacity-90 disabled:opacity-50"
            >
              <Plus size={15} strokeWidth={2.5} />
              <span>{t('shopping.addItem')}</span>
            </button>
          </div>
          <input
            type="text"
            value={s.newNote}
            onChange={(e) => s.setNewNote(e.target.value)}
            placeholder={t('shopping.notePlaceholder')}
            aria-label={t('shopping.notePlaceholder')}
            className="w-full rounded-xl border border-edge-faint bg-surface-secondary px-3 py-1.5 text-caption text-content placeholder:text-content-faint focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </form>
      )}

      {/* Progress & filter bar */}
      {s.counts.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-edge-faint bg-surface-card px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-full bg-surface-tertiary p-1">
              {SHOPPING_FILTERS.map((f) => {
                const active = s.filter === f;
                const count = f === 'all' ? s.counts.total : f === 'open' ? s.counts.open : s.counts.checked;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => s.setFilter(f)}
                    aria-pressed={active}
                    className={`rounded-full px-3 py-1 text-caption font-medium transition-colors ${
                      active ? 'bg-surface-card text-content shadow-card' : 'text-content-muted'
                    }`}
                  >
                    {shoppingFilterLabel(f, t)} ({count})
                  </button>
                );
              })}
            </div>
            <div className="hidden items-center gap-2 sm:flex">
              <div className="h-2 w-24 overflow-hidden rounded-full bg-surface-tertiary">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
              </div>
              <span className="text-caption text-content-muted">
                {s.counts.checked}/{s.counts.total}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {s.canLogExpense && s.unlinkedCheckedItems.length > 0 && (
              <button
                type="button"
                onClick={() => s.openExpenseForItems(s.unlinkedCheckedItems)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent-subtle px-3 py-1.5 text-caption font-medium text-accent hover:opacity-90"
              >
                <Receipt size={14} />
                <span>{t('shopping.logCheckedToCosts', { count: s.unlinkedCheckedItems.length })}</span>
              </button>
            )}
            {s.canEdit && s.counts.checked > 0 && (
              <button
                type="button"
                onClick={() => void s.clearChecked()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-edge bg-surface-secondary px-3 py-1.5 text-caption font-medium text-content-secondary hover:bg-surface-hover"
              >
                <Trash2 size={14} />
                <span>{t('shopping.clearChecked')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Category filter chips */}
      {s.categories.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => s.setCategoryFilter(null)}
            className={`rounded-full px-3 py-1 text-caption font-medium ${
              s.categoryFilter === null
                ? 'bg-accent text-accent-text'
                : 'border border-edge-faint bg-surface-card text-content-muted'
            }`}
          >
            {t('shopping.filter.allCategories')}
          </button>
          {s.categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => s.setCategoryFilter(s.categoryFilter === cat ? null : cat)}
              className={`rounded-full px-3 py-1 text-caption font-medium ${
                s.categoryFilter === cat
                  ? 'bg-accent text-accent-text'
                  : 'border border-edge-faint bg-surface-card text-content-muted'
              }`}
            >
              {shoppingCategoryLabel(cat, t)}
            </button>
          ))}
        </div>
      )}

      {/* Empty state */}
      {s.groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-edge-faint bg-surface-card px-6 py-12 text-center">
          <ShoppingCart size={32} className="text-content-faint" />
          <p className="text-body font-medium text-content-secondary">
            {s.counts.total === 0 ? t('shopping.empty') : t('shopping.emptyFilter')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {s.groups.map((group) => (
            <section
              key={group.category ?? '__uncategorized'}
              className="overflow-hidden rounded-2xl border border-edge-faint bg-surface-card shadow-card"
            >
              <header className="flex items-center justify-between border-b border-edge-faint bg-surface-secondary px-4 py-2">
                <h3 className="text-caption font-semibold uppercase tracking-wide text-content-muted">
                  {shoppingCategoryLabel(group.category, t)}
                </h3>
                <span className="text-caption text-content-faint">{group.items.length}</span>
              </header>
              <ul className="divide-y divide-edge-faint">
                {group.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-hover">
                    <button
                      type="button"
                      disabled={!s.canEdit}
                      onClick={() => s.toggleItem(item)}
                      aria-label={item.checked ? t('shopping.markUnchecked') : t('shopping.markChecked')}
                      aria-pressed={item.checked}
                      className={`flex h-5 w-5 flex-none items-center justify-center rounded-md border transition-colors ${
                        item.checked
                          ? 'border-accent bg-accent text-accent-text'
                          : 'border-edge bg-surface-input text-transparent'
                      }`}
                    >
                      <Check size={13} strokeWidth={3} />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-body font-medium ${
                            item.checked ? 'text-content-faint line-through' : 'text-content'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.budget_item_id != null && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success">
                            <Receipt size={11} />
                            {t('shopping.inBudget')}
                          </span>
                        )}
                      </div>
                      {item.note && <p className="truncate text-caption text-content-muted">{item.note}</p>}
                    </div>

                    {/* Quantity stepper */}
                    <div className="flex items-center gap-1 rounded-lg border border-edge-faint bg-surface-secondary px-1 py-0.5">
                      {s.canEdit && (
                        <button
                          type="button"
                          onClick={() => void s.stepQuantity(item, -1)}
                          disabled={item.quantity <= 1}
                          aria-label={t('shopping.decreaseQuantity')}
                          className="rounded p-1 text-content-muted hover:bg-surface-hover disabled:opacity-40"
                        >
                          <Minus size={12} />
                        </button>
                      )}
                      <span className="min-w-6 text-center text-caption font-semibold text-content">
                        {item.quantity}
                      </span>
                      {s.canEdit && (
                        <button
                          type="button"
                          onClick={() => void s.stepQuantity(item, 1)}
                          aria-label={t('shopping.increaseQuantity')}
                          className="rounded p-1 text-content-muted hover:bg-surface-hover"
                        >
                          <Plus size={12} />
                        </button>
                      )}
                    </div>

                    {s.canLogExpense && item.budget_item_id == null && item.id > 0 && (
                      <button
                        type="button"
                        onClick={() => s.openExpenseForItems([item])}
                        title={t('shopping.logToCosts')}
                        aria-label={t('shopping.logToCosts')}
                        className="rounded-lg p-1.5 text-content-muted hover:bg-surface-tertiary hover:text-accent"
                      >
                        <Receipt size={15} />
                      </button>
                    )}

                    {s.canEdit && (
                      <button
                        type="button"
                        onClick={() => s.startEdit(item)}
                        title={t('common.edit')}
                        aria-label={t('common.edit')}
                        className="rounded-lg p-1.5 text-content-muted hover:bg-surface-tertiary hover:text-content"
                      >
                        <Pencil size={15} />
                      </button>
                    )}

                    {s.canEdit && (
                      <button
                        type="button"
                        onClick={() => void s.removeItem(item.id)}
                        title={t('common.delete')}
                        aria-label={t('common.delete')}
                        className="rounded-lg p-1.5 text-content-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {/* Edit item modal */}
      {s.editingItem && <ShoppingEditModal s={s} />}

      {/* Log to Costs modal */}
      {s.expenseItems && (
        <div className="bg-surface/70 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-edge bg-surface-card p-5 shadow-modal">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-subtitle font-semibold text-content">{t('shopping.expense.modalTitle')}</h3>
              <button
                type="button"
                onClick={s.closeExpense}
                aria-label={t('common.close')}
                className="rounded-lg p-1 text-content-muted hover:bg-surface-hover"
              >
                <X size={18} />
              </button>
            </div>
            <ShoppingExpenseForm {...s.expenseFormProps} />
          </div>
        </div>
      )}
    </div>
  );
}

function ShoppingEditModal({ s }: Readonly<{ s: ReturnType<typeof useShoppingList> }>) {
  const { t } = s;
  return (
    <div className="bg-surface/70 fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-edge bg-surface-card p-5 shadow-modal">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-subtitle font-semibold text-content">{t('shopping.editItem')}</h3>
          <button
            type="button"
            onClick={s.cancelEdit}
            aria-label={t('common.close')}
            className="rounded-lg p-1 text-content-muted hover:bg-surface-hover"
          >
            <X size={18} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void s.saveEdit();
          }}
          className="flex flex-col gap-3"
        >
          <label className="flex flex-col gap-1">
            <span className="text-caption font-medium text-content-secondary">{t('shopping.itemName')}</span>
            <input
              type="text"
              value={s.editName}
              onChange={(e) => s.setEditName(e.target.value)}
              className="rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content focus:outline-none focus:ring-2 focus:ring-accent"
              required
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-caption font-medium text-content-secondary">{t('shopping.quantity')}</span>
              <input
                type="number"
                min={1}
                max={9999}
                value={s.editQuantity}
                onChange={(e) => s.setEditQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                className="rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-caption font-medium text-content-secondary">{t('shopping.categoryLabel')}</span>
              <input
                type="text"
                list="shopping-category-presets"
                value={s.editCategory}
                onChange={(e) => s.setEditCategory(e.target.value)}
                placeholder={t('shopping.category.uncategorized')}
                className="rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content focus:outline-none focus:ring-2 focus:ring-accent"
              />
              <datalist id="shopping-category-presets">
                {s.categoryChoices.map((cat) => (
                  <option key={cat} value={cat}>
                    {shoppingCategoryLabel(cat, t)}
                  </option>
                ))}
              </datalist>
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-caption font-medium text-content-secondary">{t('shopping.noteLabel')}</span>
            <input
              type="text"
              value={s.editNote}
              onChange={(e) => s.setEditNote(e.target.value)}
              placeholder={t('shopping.notePlaceholder')}
              className="rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </label>
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={s.cancelEdit}
              className="rounded-xl border border-edge bg-surface-secondary px-4 py-2 text-control font-medium text-content-secondary"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={s.savingEdit || !s.editName.trim()}
              className="rounded-xl bg-accent px-4 py-2 text-control font-medium text-accent-text disabled:opacity-50"
            >
              {t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
