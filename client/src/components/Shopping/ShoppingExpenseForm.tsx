import { type CostCategory } from '@trek/shared';
import type { TripMember } from '../../types';
import { avatarSrc } from '../../utils/avatarSrc';
import { COST_CATEGORY_LIST } from '../Budget/costsCategories';
import { CustomDatePicker } from '../shared/CustomDateTimePicker';
import CustomSelect from '../shared/CustomSelect';

export interface ShoppingExpenseFormProps {
  t: (key: string, params?: Record<string, string | number>) => string;
  itemCount: number;
  name: string;
  onNameChange: (v: string) => void;
  amount: string;
  onAmountChange: (v: string) => void;
  currency: string;
  onCurrencyChange: (v: string) => void;
  category: CostCategory;
  onCategoryChange: (v: CostCategory) => void;
  date: string;
  onDateChange: (v: string) => void;
  payerId: number | null;
  onPayerIdChange: (id: number | null) => void;
  memberIds: number[];
  onToggleMember: (id: number) => void;
  tripMembers: TripMember[];
  submitting: boolean;
  hideActions?: boolean;
  onCancel: () => void;
  onSubmit: () => void;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-edge bg-surface-input px-3 py-2 text-body text-content focus:outline-none focus:ring-2 focus:ring-accent';

export function ShoppingExpenseForm({
  t,
  itemCount,
  name,
  onNameChange,
  amount,
  onAmountChange,
  currency,
  onCurrencyChange,
  category,
  onCategoryChange,
  date,
  onDateChange,
  payerId,
  onPayerIdChange,
  memberIds,
  onToggleMember,
  tripMembers,
  submitting,
  hideActions = false,
  onCancel,
  onSubmit,
}: Readonly<ShoppingExpenseFormProps>) {
  const categoryOptions = COST_CATEGORY_LIST.map(({ key, labelKey, Icon, color }) => ({
    value: key,
    label: t(labelKey),
    icon: <Icon size={14} style={{ color }} />,
  }));

  const payerOptions = tripMembers.map((m) => {
    const src = m.avatar_url || avatarSrc(m.avatar);
    return {
      value: String(m.id),
      label: m.username,
      icon: src ? (
        <img src={src} alt="" className="size-[18px] rounded-full object-cover" />
      ) : (
        <span className="inline-flex size-[18px] items-center justify-center rounded-full bg-surface-tertiary text-caption font-bold text-content-muted">
          {m.username.charAt(0).toUpperCase()}
        </span>
      ),
    };
  });

  const fields = (
    <div className="flex flex-col gap-3">
      {itemCount > 0 && (
        <p className="m-0 text-caption text-content-muted">{t('shopping.expense.subtitle', { count: itemCount })}</p>
      )}

      <label className="flex flex-col gap-1">
        <span className="text-caption font-medium text-content-secondary">{t('shopping.expense.titleLabel')}</span>
        <input
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          className={INPUT_CLASS}
          required
        />
      </label>

      <div className="grid grid-cols-3 gap-2">
        <label className="col-span-2 flex flex-col gap-1">
          <span className="text-caption font-medium text-content-secondary">{t('shopping.expense.amount')}</span>
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => onAmountChange(e.target.value)}
            placeholder="0.00"
            className={INPUT_CLASS}
            required
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-caption font-medium text-content-secondary">{t('shopping.expense.currency')}</span>
          <input
            type="text"
            maxLength={3}
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value.toUpperCase())}
            className={`${INPUT_CLASS} uppercase`}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-caption font-medium text-content-secondary">{t('shopping.expense.category')}</span>
          <CustomSelect
            ariaLabel={t('shopping.expense.category')}
            value={category}
            onChange={(v) => onCategoryChange(String(v) as CostCategory)}
            options={categoryOptions}
            size="sm"
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-caption font-medium text-content-secondary">{t('shopping.expense.date')}</span>
          <CustomDatePicker ariaLabel={t('shopping.expense.date')} value={date} onChange={onDateChange} />
        </div>
      </div>

      {tripMembers.length > 0 && (
        <>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-caption font-medium text-content-secondary">{t('shopping.expense.paidBy')}</span>
            <CustomSelect
              ariaLabel={t('shopping.expense.paidBy')}
              value={payerId != null ? String(payerId) : ''}
              onChange={(v) => onPayerIdChange(v ? Number(v) : null)}
              options={payerOptions}
              size="sm"
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-caption font-medium text-content-secondary">
              {t('shopping.expense.splitBetween')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {tripMembers.map((m) => {
                const selected = memberIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onToggleMember(m.id)}
                    aria-pressed={selected}
                    className={`rounded-full px-3 py-1 text-caption font-medium transition-colors ${
                      selected
                        ? 'bg-accent text-accent-text'
                        : 'border border-edge bg-surface-secondary text-content-muted'
                    }`}
                  >
                    {m.username}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {!hideActions && (
        <div className="mt-2 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-edge bg-surface-secondary px-4 py-2 text-control font-medium text-content-secondary hover:bg-surface-hover"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-accent px-4 py-2 text-control font-medium text-accent-text hover:opacity-90 disabled:opacity-50"
          >
            {t('shopping.expense.submit')}
          </button>
        </div>
      )}
    </div>
  );

  if (hideActions) return fields;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {fields}
    </form>
  );
}
