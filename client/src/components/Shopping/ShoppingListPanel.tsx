import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  ListPlus,
  Minus,
  MoreHorizontal,
  Plus,
  Receipt,
  ShoppingCart,
  Trash2,
  Unlink,
} from 'lucide-react';
import { useId, useState } from 'react';
import type { ShoppingItem, TripMember } from '../../types';
import { PopoverItem } from '../Packing/PackingPopover';
import { katColor } from '../Packing/packingListPanel.helpers';
import { POPOVER } from '../Packing/packingPopoverStyles';
import CustomSelect from '../shared/CustomSelect';
import {
  DialogButton,
  DialogFooter,
  DialogHeader,
  DialogShell,
  DialogTile,
  FooterSpacer,
  NEUTRAL_TINT,
} from '../shared/DialogShell';
import EmptyState from '../shared/EmptyState';
import NameDialog from '../shared/NameDialog';
import { Tooltip } from '../shared/Tooltip';
import { ShoppingExpenseForm } from './ShoppingExpenseForm';
import { shoppingCategoryLabel } from './shoppingListModel';
import { useShoppingList } from './useShoppingList';

export interface ShoppingListPanelProps {
  tripId: number;
  items: ShoppingItem[];
  tripMembers?: TripMember[];
  /** Incremented by the Lists header bar's primary Add button. */
  addItemSignal?: number;
}

type ShoppingState = ReturnType<typeof useShoppingList>;

export default function ShoppingListPanel({
  tripId,
  items,
  tripMembers = [],
  addItemSignal = 0,
}: Readonly<ShoppingListPanelProps>) {
  const s = useShoppingList({ tripId, items, tripMembers, addItemSignal });
  const { t } = s;

  return (
    <div className="flex h-full flex-col">
      <ShoppingToolbar s={s} />

      <div className="flex-1 overflow-y-auto pb-4 pt-2.5">
        {s.counts.total === 0 ? (
          <EmptyState
            scene="packing"
            title={t('shopping.empty')}
            action={
              s.canEdit ? (
                <button
                  type="button"
                  onClick={() => s.openCreateModal()}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-accent px-3.5 py-2 text-control font-medium text-accent-text hover:opacity-90"
                >
                  <Plus size={14} strokeWidth={2.5} />
                  {t('shopping.addItem')}
                </button>
              ) : undefined
            }
          />
        ) : s.groups.length === 0 ? (
          <div className="px-5 py-10 text-center text-body text-content-faint">
            <p className="m-0">{t('shopping.emptyFilter')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {s.groups.map((group) => (
              <ShoppingCategoryCard key={group.category ?? '__uncategorized'} group={group} s={s} />
            ))}
          </div>
        )}
      </div>

      <ShoppingItemDialog s={s} />
      <ShoppingExpenseDialog s={s} />
    </div>
  );
}

function ShoppingToolbar({ s }: Readonly<{ s: ShoppingState }>) {
  const { t } = s;
  const [menuOpen, setMenuOpen] = useState(false);
  const pct = s.counts.total > 0 ? Math.round((s.counts.checked / s.counts.total) * 100) : 0;

  return (
    <div className="flex flex-none flex-wrap items-center gap-2.5 pt-2.5">
      {/* Gentle non-destructive Hide bought toggle */}
      {s.counts.total > 0 && (
        <button
          type="button"
          onClick={s.toggleHideBought}
          aria-pressed={s.hideBought}
          className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-caption font-semibold transition-all ${
            s.hideBought
              ? 'bg-content text-surface shadow-sm'
              : 'bg-surface-tertiary text-content-muted hover:text-content'
          }`}
        >
          {s.hideBought ? <EyeOff size={13} /> : <Eye size={13} />}
          <span>{t('shopping.hideBought')}</span>
          {s.counts.checked > 0 && (
            <span
              className={`rounded-full px-1.5 text-caption font-bold tabular-nums ${
                s.hideBought ? 'bg-surface text-content' : 'bg-surface-card text-content-faint'
              }`}
            >
              {s.counts.checked}
            </span>
          )}
        </button>
      )}

      {/* Trip category filter pills */}
      {s.categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => s.setCategoryFilter(null)}
            aria-pressed={s.categoryFilter === null}
            className={`rounded-full px-2.5 py-1 text-caption font-medium transition-colors ${
              s.categoryFilter === null
                ? 'bg-accent text-accent-text'
                : 'bg-surface-tertiary text-content-muted hover:text-content'
            }`}
          >
            {t('shopping.filter.allCategories')}
          </button>
          {s.categories.map((cat) => {
            const active = s.categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => s.setCategoryFilter(active ? null : cat)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-medium transition-colors ${
                  active ? 'bg-accent text-accent-text' : 'bg-surface-tertiary text-content-muted hover:text-content'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: active ? 'currentColor' : katColor(cat, s.categories) }}
                />
                {shoppingCategoryLabel(cat, t)}
              </button>
            );
          })}
        </div>
      )}

      {/* Right side: progress indicator + Costs log + overflow menu for Clear bought */}
      <div className="ms-auto flex flex-wrap items-center gap-2.5">
        {s.counts.total > 0 && (
          <div className="inline-flex items-center gap-2.5 text-caption tabular-nums text-content-muted">
            {pct === 100 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-success">
                <CheckCheck size={14} strokeWidth={2.5} />
                {s.counts.checked}/{s.counts.total}
              </span>
            ) : (
              <span>
                {s.counts.checked}/{s.counts.total}
              </span>
            )}
            <span aria-hidden="true" className="h-1.5 w-[120px] overflow-hidden rounded-full bg-surface-tertiary">
              <span
                className={`block h-full rounded-full transition-[width] duration-500 ${
                  pct === 100 ? 'bg-success' : 'bg-accent'
                }`}
                style={{ width: `${pct}%` }}
              />
            </span>
          </div>
        )}

        {s.canLogExpense && s.unlinkedCheckedItems.length > 0 && (
          <button
            type="button"
            onClick={() => s.openExpenseForItems(s.unlinkedCheckedItems)}
            className="bg-accent-soft inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-caption font-semibold text-accent hover:opacity-90"
          >
            <Receipt size={13} />
            <span>{t('shopping.logCheckedToCosts', { count: s.unlinkedCheckedItems.length })}</span>
          </button>
        )}

        {s.canEdit && s.counts.checked > 0 && (
          <div className="relative flex">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={t('common.showMore')}
              title={t('common.showMore')}
              className="grid size-7 place-items-center rounded-full bg-surface-tertiary text-content-muted hover:text-content"
            >
              <MoreHorizontal size={14} strokeWidth={2.2} />
            </button>
            {menuOpen && <div role="presentation" className="fixed inset-0 z-50" onClick={() => setMenuOpen(false)} />}
            <div
              role="menu"
              hidden={!menuOpen}
              className="trek-menu-enter absolute end-0 top-full z-[var(--z-bar)] mt-1.5 w-[210px] origin-top-right"
              style={POPOVER}
            >
              <PopoverItem
                icon={<Trash2 size={13} />}
                label={t('shopping.clearChecked')}
                danger
                onClick={() => {
                  setMenuOpen(false);
                  void s.clearChecked();
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ShoppingCategoryCard({ group, s }: Readonly<{ group: ShoppingState['groups'][number]; s: ShoppingState }>) {
  const { t } = s;
  const key = group.category ?? '__uncategorized';
  const open = !s.collapsed[key];
  const checkedCount = group.items.filter((i) => i.checked).length;
  const dot = katColor(key, s.categories);

  return (
    <section className="self-start overflow-hidden rounded-2xl border border-edge-secondary bg-surface-card">
      <div className="flex items-center gap-2 bg-surface-tertiary py-2.5 pe-3 ps-3.5">
        <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: dot }} />
        <button
          type="button"
          onClick={() => s.toggleCategory(key)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-start font-[inherit]"
        >
          <span className="truncate text-body font-semibold text-content">
            {shoppingCategoryLabel(group.category, t)}
          </span>
          <span className="rounded-full bg-surface-card px-2 py-0.5 text-caption font-semibold tabular-nums text-content-muted">
            {checkedCount}/{group.items.length}
          </span>
        </button>

        {s.canEdit && (
          <button
            type="button"
            onClick={() => s.openCreateModal(group.category)}
            aria-label={t('shopping.addItem')}
            title={t('shopping.addItem')}
            className="grid size-7 flex-none place-items-center rounded-lg text-content-muted hover:bg-surface-card hover:text-content"
          >
            <Plus size={14} strokeWidth={2.4} />
          </button>
        )}

        <button
          type="button"
          onClick={() => s.toggleCategory(key)}
          aria-label={shoppingCategoryLabel(group.category, t)}
          className="grid size-7 flex-none place-items-center rounded-lg text-content-faint hover:bg-surface-card hover:text-content"
        >
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
        </button>
      </div>

      {open && (
        <ul className="m-0 list-none divide-y divide-edge-faint p-0">
          {group.items.map((item) => (
            <ShoppingItemRow key={item.id} item={item} s={s} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ShoppingItemRow({ item, s }: Readonly<{ item: ShoppingItem; s: ShoppingState }>) {
  const { t } = s;
  const linkedBudget = item.budget_item_id != null ? s.budgetById.get(item.budget_item_id) : undefined;

  return (
    <li className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-surface-hover">
      <button
        type="button"
        disabled={!s.canEdit}
        onClick={() => s.toggleItem(item)}
        aria-label={item.checked ? t('shopping.markUnchecked') : t('shopping.markChecked')}
        aria-pressed={item.checked}
        className={`flex size-[18px] flex-none items-center justify-center rounded-[6px] border transition-colors ${
          item.checked
            ? 'border-accent bg-accent text-accent-text'
            : 'border-edge bg-surface-input text-transparent hover:border-accent'
        }`}
      >
        <Check size={12} strokeWidth={3} />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => s.canEdit && s.openEditModal(item)}
            disabled={!s.canEdit}
            className={`min-w-0 truncate border-0 bg-transparent p-0 text-start font-[inherit] text-body font-medium disabled:cursor-default ${
              item.checked ? 'text-content-faint line-through' : 'text-content'
            }`}
          >
            {item.name}
          </button>
          {item.budget_item_id != null &&
            (s.canLogExpense && linkedBudget ? (
              <button
                type="button"
                onClick={() => s.openEditExpense(linkedBudget, item)}
                title={t('shopping.expense.editTitle')}
                className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success hover:opacity-80"
              >
                <Receipt size={11} />
                {t('shopping.inBudget')}
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success">
                <Receipt size={11} />
                {t('shopping.inBudget')}
              </span>
            ))}
        </div>
        {item.note && <p className="m-0 truncate text-caption text-content-muted">{item.note}</p>}
      </div>

      {/* Quantity control */}
      {s.canEdit ? (
        <div className="flex flex-none items-center gap-0.5 rounded-full bg-surface-tertiary px-1 py-0.5">
          <button
            type="button"
            onClick={() => void s.stepQuantity(item, -1)}
            disabled={item.quantity <= 1}
            aria-label={t('shopping.decreaseQuantity')}
            className="grid size-5 place-items-center rounded-full text-content-muted hover:bg-surface-card hover:text-content disabled:opacity-35"
          >
            <Minus size={11} />
          </button>
          <span className="min-w-5 text-center text-caption font-semibold tabular-nums text-content">
            {item.quantity}
          </span>
          <button
            type="button"
            onClick={() => void s.stepQuantity(item, 1)}
            aria-label={t('shopping.increaseQuantity')}
            className="grid size-5 place-items-center rounded-full text-content-muted hover:bg-surface-card hover:text-content"
          >
            <Plus size={11} />
          </button>
        </div>
      ) : (
        item.quantity > 1 && (
          <span className="flex-none text-caption font-medium tabular-nums text-content-faint">×{item.quantity}</span>
        )
      )}

      {s.canLogExpense && item.budget_item_id == null && item.id > 0 && (
        <button
          type="button"
          onClick={() => s.openExpenseForItems([item])}
          title={t('shopping.logToCosts')}
          aria-label={t('shopping.logToCosts')}
          className="grid size-7 flex-none place-items-center rounded-lg text-content-muted hover:bg-surface-tertiary hover:text-accent"
        >
          <Receipt size={14} />
        </button>
      )}
    </li>
  );
}

function ShoppingItemDialog({ s }: Readonly<{ s: ShoppingState }>) {
  const { t } = s;
  const labelId = useId();
  const [namingCategory, setNamingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const isEditing = s.editingItem !== null;
  const linkedBudget =
    s.editingItem?.budget_item_id != null ? s.budgetById.get(s.editingItem.budget_item_id) : undefined;

  const trimmedCat = s.formCategory.trim();
  const categoryOptions = [
    { value: '', label: t('shopping.category.uncategorized') },
    ...s.categories.map((c) => ({
      value: c,
      label: shoppingCategoryLabel(c, t),
      icon: (
        <span
          aria-hidden="true"
          className="inline-block size-2 rounded-full"
          style={{ background: katColor(c, s.categories) }}
        />
      ),
    })),
    ...(trimmedCat && !s.categories.includes(trimmedCat)
      ? [
          {
            value: trimmedCat,
            label: `${shoppingCategoryLabel(trimmedCat, t)} (${t('todo.newCategoryLabel')})`,
            icon: (
              <span
                aria-hidden="true"
                className="inline-block size-2 rounded-full"
                style={{ background: katColor(trimmedCat, s.categories) }}
              />
            ),
          },
        ]
      : []),
  ];

  const confirmNewCategory = () => {
    const name = newCategoryName.trim();
    if (!name) return;
    s.setFormCategory(name);
    setNamingCategory(false);
    setNewCategoryName('');
  };

  return (
    <>
      <DialogShell
        open={s.itemModalOpen}
        onClose={s.closeItemModal}
        labelledBy={labelId}
        width="narrow"
        blocked={namingCategory}
        onSubmit={(e) => {
          e.preventDefault();
          void s.saveItemModal();
        }}
        header={
          <DialogHeader
            labelId={labelId}
            tint={NEUTRAL_TINT}
            tile={
              <DialogTile>
                <ShoppingCart size={20} className="text-accent" />
              </DialogTile>
            }
            title={isEditing ? t('shopping.editItem') : t('shopping.addItem')}
            onClose={s.closeItemModal}
          />
        }
        footer={
          <DialogFooter>
            {isEditing && (
              <DialogButton
                variant="danger"
                icon={<Trash2 size={14} />}
                disabled={s.savingItem}
                onClick={() => void s.deleteEditingItem()}
              >
                {t('common.delete')}
              </DialogButton>
            )}
            <FooterSpacer />
            <DialogButton onClick={s.closeItemModal}>{t('common.cancel')}</DialogButton>
            <DialogButton type="submit" variant="primary" disabled={s.savingItem || !s.formName.trim()}>
              {isEditing ? t('common.save') : t('shopping.addItem')}
            </DialogButton>
          </DialogFooter>
        }
      >
        <div className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="text-caption font-medium text-content-secondary">{t('shopping.itemName')}</span>
            <input
              type="text"
              autoFocus
              required
              value={s.formName}
              onChange={(e) => s.setFormName(e.target.value)}
              placeholder={t('shopping.addPlaceholder')}
              className="rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content placeholder:text-content-faint focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-caption font-medium text-content-secondary">{t('shopping.quantity')}</span>
              <input
                type="number"
                min={1}
                max={9999}
                value={s.formQuantity}
                onChange={(e) => s.setFormQuantity(Math.max(1, Number.parseInt(e.target.value, 10) || 1))}
                className="rounded-xl border border-edge bg-surface-input px-3 py-2 text-body tabular-nums text-content focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </label>

            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-caption font-medium text-content-secondary">{t('shopping.categoryLabel')}</span>
              <div className="flex items-start gap-1.5">
                <div className="min-w-0 flex-1">
                  <CustomSelect
                    ariaLabel={t('shopping.categoryLabel')}
                    value={trimmedCat}
                    onChange={(v) => s.setFormCategory(String(v))}
                    options={categoryOptions}
                    placeholder={t('shopping.category.uncategorized')}
                    size="sm"
                  />
                </div>
                <Tooltip label={t('shopping.addCategory')}>
                  <button
                    type="button"
                    onClick={() => setNamingCategory(true)}
                    aria-label={t('shopping.addCategory')}
                    className="trek-form-square grid flex-none place-items-center rounded-[10px] border border-edge bg-surface-input text-content-muted hover:bg-surface-hover"
                  >
                    <Plus size={14} />
                  </button>
                </Tooltip>
              </div>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-caption font-medium text-content-secondary">{t('shopping.noteLabel')}</span>
            <input
              type="text"
              value={s.formNote}
              onChange={(e) => s.setFormNote(e.target.value)}
              placeholder={t('shopping.notePlaceholder')}
              className="rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content placeholder:text-content-faint focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </label>

          {/* Linked Costs entry management */}
          {s.editingItem && s.editingItem.budget_item_id != null && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-edge-faint bg-surface-secondary px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <Receipt size={14} className="shrink-0 text-success" />
                <span className="truncate text-caption font-medium text-content">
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
                    className="rounded-lg bg-surface-card px-2.5 py-1 text-caption font-medium text-content ring-1 ring-edge-faint hover:bg-surface-hover"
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
                  className="inline-flex items-center gap-1 rounded-lg bg-surface-card px-2.5 py-1 text-caption font-medium text-content-muted ring-1 ring-edge-faint hover:bg-danger-soft hover:text-danger"
                >
                  <Unlink size={12} />
                  {t('shopping.expense.unlink')}
                </button>
              </div>
            </div>
          )}
        </div>
      </DialogShell>

      <NameDialog
        open={namingCategory}
        title={t('shopping.addCategory')}
        icon={ListPlus}
        placeholder={t('shopping.newCategoryPlaceholder')}
        confirmLabel={t('common.add')}
        value={newCategoryName}
        onChange={setNewCategoryName}
        onConfirm={confirmNewCategory}
        onClose={() => {
          setNamingCategory(false);
          setNewCategoryName('');
        }}
      />
    </>
  );
}

function ShoppingExpenseDialog({ s }: Readonly<{ s: ShoppingState }>) {
  const { t } = s;
  const labelId = useId();
  const isEditing = s.editingBudgetItem !== null;

  return (
    <DialogShell
      open={s.expenseModalOpen}
      onClose={s.closeExpense}
      labelledBy={labelId}
      width="narrow"
      onSubmit={(e) => {
        e.preventDefault();
        s.expenseFormProps.onSubmit();
      }}
      header={
        <DialogHeader
          labelId={labelId}
          tint={NEUTRAL_TINT}
          tile={
            <DialogTile>
              <Receipt size={20} className="text-accent" />
            </DialogTile>
          }
          title={isEditing ? t('shopping.expense.editTitle') : t('shopping.expense.modalTitle')}
          onClose={s.closeExpense}
        />
      }
      footer={
        <DialogFooter>
          {isEditing && (
            <DialogButton
              variant="danger"
              icon={<Trash2 size={14} />}
              disabled={s.expenseFormProps.submitting}
              onClick={() => void s.deleteEditingExpense()}
            >
              {t('shopping.expense.delete')}
            </DialogButton>
          )}
          {isEditing && s.expenseSourceItem && (
            <DialogButton
              icon={<Unlink size={14} />}
              disabled={s.expenseFormProps.submitting}
              onClick={() => {
                if (s.expenseSourceItem) void s.unlinkItemFromExpense(s.expenseSourceItem);
              }}
            >
              {t('shopping.expense.unlink')}
            </DialogButton>
          )}
          <FooterSpacer />
          <DialogButton onClick={s.closeExpense}>{t('common.cancel')}</DialogButton>
          <DialogButton type="submit" variant="primary" disabled={s.expenseFormProps.submitting}>
            {isEditing ? t('common.save') : t('shopping.expense.submit')}
          </DialogButton>
        </DialogFooter>
      }
    >
      {s.expenseModalOpen && <ShoppingExpenseForm {...s.expenseFormProps} hideActions />}
    </DialogShell>
  );
}
