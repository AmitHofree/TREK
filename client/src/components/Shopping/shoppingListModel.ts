import {
  SHOPPING_PRESET_CATEGORIES,
  type CostCategory,
  type ShoppingItem,
  type ShoppingPresetCategory,
} from '@trek/shared';

export const SHOPPING_FILTERS = ['all', 'open', 'done'] as const;
export type ShoppingFilter = (typeof SHOPPING_FILTERS)[number];

const PRESET_SET = new Set<string>(SHOPPING_PRESET_CATEGORIES);
const PRESET_RANK = new Map<string, number>(SHOPPING_PRESET_CATEGORIES.map((c, idx) => [c, idx]));

export function isPresetShoppingCategory(category: string | null | undefined): category is ShoppingPresetCategory {
  return typeof category === 'string' && PRESET_SET.has(category);
}

export interface ShoppingCounts {
  total: number;
  checked: number;
  open: number;
  unlinkedChecked: number;
}

export function shoppingCounts(items: ShoppingItem[]): ShoppingCounts {
  let checked = 0;
  let unlinkedChecked = 0;
  for (const item of items) {
    if (item.checked) {
      checked += 1;
      if (item.budget_item_id == null) unlinkedChecked += 1;
    }
  }
  return {
    total: items.length,
    checked,
    open: items.length - checked,
    unlinkedChecked,
  };
}

export function shoppingCategories(items: ShoppingItem[]): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    const cat = item.category?.trim();
    if (cat) seen.add(cat);
  }
  return [...seen].sort((a, b) => {
    const ra = PRESET_RANK.get(a);
    const rb = PRESET_RANK.get(b);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return a.localeCompare(b);
  });
}

export interface ShoppingCategoryGroup {
  category: string | null;
  items: ShoppingItem[];
}

export function groupShoppingItems(
  items: ShoppingItem[],
  filter: ShoppingFilter,
  categoryFilter: string | null
): ShoppingCategoryGroup[] {
  const filtered = items.filter((item) => {
    if (filter === 'open' && item.checked) return false;
    if (filter === 'done' && !item.checked) return false;
    if (categoryFilter !== null && (item.category ?? '') !== categoryFilter) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (a.checked !== b.checked) return a.checked ? 1 : -1;
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    return a.id - b.id;
  });

  const byCategory = new Map<string | null, ShoppingItem[]>();
  for (const item of sorted) {
    const key = item.category?.trim() ? item.category.trim() : null;
    const bucket = byCategory.get(key);
    if (bucket) bucket.push(item);
    else byCategory.set(key, [item]);
  }

  return [...byCategory.entries()]
    .sort(([a], [b]) => {
      if (a === null && b === null) return 0;
      if (a === null) return 1;
      if (b === null) return -1;
      const ra = PRESET_RANK.get(a);
      const rb = PRESET_RANK.get(b);
      if (ra !== undefined && rb !== undefined) return ra - rb;
      if (ra !== undefined) return -1;
      if (rb !== undefined) return 1;
      return a.localeCompare(b);
    })
    .map(([category, groupItems]) => ({ category, items: groupItems }));
}

export function defaultCostCategoryForItems(items: ShoppingItem[]): CostCategory {
  const cats = new Set(items.map((i) => (i.category || '').toLowerCase()));
  if (cats.size === 1) {
    const only = [...cats][0];
    if (only === 'souvenirs') return 'shopping';
    if (only === 'drugstore') return 'health';
    if (only === 'supermarket' || only === 'drinks' || only === 'bakery') return 'groceries';
  }
  return 'groceries';
}

export function defaultExpenseNameForItems(items: ShoppingItem[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0].name;
  const preview = items
    .slice(0, 2)
    .map((i) => i.name)
    .join(', ');
  const rest = items.length - 2;
  return rest > 0 ? `${preview} +${rest}` : preview;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shoppingFilterLabel(filter: ShoppingFilter, t: (key: string) => string): string {
  if (filter === 'open') return t('shopping.filter.open');
  if (filter === 'done') return t('shopping.filter.done');
  return t('shopping.filter.all');
}

export function shoppingCategoryLabel(category: string | null, t: (key: string) => string): string {
  if (!category) return t('shopping.category.uncategorized');
  switch (category) {
    case 'supermarket':
      return t('shopping.category.supermarket');
    case 'drinks':
      return t('shopping.category.drinks');
    case 'drugstore':
      return t('shopping.category.drugstore');
    case 'bakery':
      return t('shopping.category.bakery');
    case 'souvenirs':
      return t('shopping.category.souvenirs');
    case 'other':
      return t('shopping.category.other');
    default:
      return category;
  }
}
