import {
  SHOPPING_PRESET_CATEGORIES,
  type CostCategory,
  type ShoppingItem,
  type ShoppingPresetCategory,
} from '@trek/shared';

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

/**
 * Distinct non-empty categories present on the list, sorted alphabetically
 * (presets stay stably ordered if present).
 */
export function shoppingCategories(items: ShoppingItem[]): string[] {
  const seen = new Set<string>();
  for (const item of items) {
    const trimmed = item.category?.trim();
    if (trimmed) seen.add(trimmed);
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

/**
 * Filters shopping items by Hide-bought toggle and optional category, then
 * groups by category with unchecked items first inside each group.
 */
export function groupShoppingItems(
  items: ShoppingItem[],
  hideBought: boolean,
  categoryFilter: string | null
): ShoppingCategoryGroup[] {
  const filtered = items.filter((item) => {
    if (hideBought && item.checked) return false;
    if (categoryFilter !== null && (item.category?.trim() || null) !== categoryFilter) return false;
    return true;
  });

  const byCategory = new Map<string | null, ShoppingItem[]>();
  for (const item of filtered) {
    const key = item.category?.trim() || null;
    const list = byCategory.get(key);
    if (list) list.push(item);
    else byCategory.set(key, [item]);
  }

  const keys = [...byCategory.keys()].sort((a, b) => {
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    const ra = PRESET_RANK.get(a);
    const rb = PRESET_RANK.get(b);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return a.localeCompare(b);
  });

  return keys.map((category) => {
    const groupItems = [...(byCategory.get(category) ?? [])].sort((a, b) => {
      if (a.checked !== b.checked) return a.checked ? 1 : -1;
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
      return a.id - b.id;
    });
    return { category, items: groupItems };
  });
}

export function defaultCostCategoryForItems(items: ShoppingItem[]): CostCategory {
  const categories = new Set(items.map((i) => (i.category || '').toLowerCase()));
  if (categories.size === 1) {
    const only = [...categories][0];
    if (only === 'souvenirs') return 'shopping';
    if (only === 'drugstore') return 'health';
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
