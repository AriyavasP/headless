export type SortKey = 'popularity' | 'date' | 'price' | 'price-desc' | 'date-asc';

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'popularity', label: 'เรียงตามความนิยม' },
  { value: 'date', label: 'เรียงตามลำดับล่าสุด' },
  { value: 'price', label: 'เรียงตามราคา: ต่ำไปสูง' },
  { value: 'price-desc', label: 'เรียงตามราคา: สูงไปต่ำ' },
  { value: 'date-asc', label: 'วันที่เก่าไปใหม่' },
];

export type GroupKey = 'best_sellers' | 'new' | 'sale' | 'featured';

export const GROUP_OPTIONS: { value: '' | GroupKey; label: string }[] = [
  { value: '', label: 'All Products' },
  { value: 'best_sellers', label: 'Best Sellers' },
  { value: 'new', label: 'New Products' },
  { value: 'sale', label: 'Sale Products' },
  { value: 'featured', label: 'Hot Products' },
];

export const DEFAULT_SORT: SortKey = 'popularity';
export const LISTING_PAGE_SIZE = 16;

export type ListingView = 'default' | 'grid' | 'list';

export type ListingState = {
  categories: string[];
  brands: string[];
  group: '' | GroupKey;
  minPrice?: number;
  maxPrice?: number;
  q: string;
  orderby: SortKey;
  view: ListingView;
};

export type RawParams = Record<string, string | string[] | undefined>;

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/i;
const MAX_SLUGS = 10;
const MAX_Q_LENGTH = 100;

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function cleanSlugs(value: string | string[] | undefined): string[] {
  const raw = firstValue(value);

  if (!raw) {
    return [];
  }

  const seen = new Set<string>();
  const slugs: string[] = [];

  for (const part of raw.split(',')) {
    const slug = part.trim();

    if (!SLUG_PATTERN.test(slug) || seen.has(slug)) {
      continue;
    }

    seen.add(slug);
    slugs.push(slug);

    if (slugs.length === MAX_SLUGS) {
      break;
    }
  }

  return slugs;
}

function cleanPrice(value: string | string[] | undefined): number | undefined {
  const raw = firstValue(value)?.trim();

  if (!raw || !/^\d{1,7}$/.test(raw)) {
    return undefined;
  }

  return Number(raw);
}

function cleanQ(value: string | string[] | undefined): string {
  const raw = firstValue(value)?.trim();

  if (!raw) {
    return '';
  }

  return raw.slice(0, MAX_Q_LENGTH);
}

function cleanView(value: string | string[] | undefined): ListingView {
  const raw = firstValue(value);

  if (raw === 'grid') {
    return 'grid';
  }

  if (raw === 'list') {
    return 'list';
  }

  return 'default';
}

export function parseListingState(params: RawParams, defaultCategories: string[] = []): ListingState {
  const categories = cleanSlugs(params.categories);
  const brands = cleanSlugs(params.brands);
  const groupParam = firstValue(params.group);
  const group = GROUP_OPTIONS.find((option) => option.value === groupParam)?.value ?? '';
  const sortParam = firstValue(params.orderby);
  const orderby = SORT_OPTIONS.find((option) => option.value === sortParam)?.value ?? DEFAULT_SORT;
  const view = cleanView(params.view);

  let minPrice = cleanPrice(params.min_price);
  let maxPrice = cleanPrice(params.max_price);

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  return {
    categories: categories.length > 0 ? categories : defaultCategories,
    brands,
    group,
    minPrice,
    maxPrice,
    q: cleanQ(params.q),
    orderby,
    view,
  };
}

export function listingPath(state: ListingState, extra?: { page?: number }): string {
  const query: string[] = [];
  let base = '/products/';

  if (state.categories.length === 1) {
    base = `/product-category/${state.categories[0]}/`;
  } else if (state.categories.length > 1) {
    query.push(`categories=${state.categories.join(',')}`);
  }

  if (state.brands.length > 0) {
    query.push(`brands=${state.brands.join(',')}`);
  }

  if (state.group) {
    query.push(`group=${state.group}`);
  }

  if (state.minPrice !== undefined) {
    query.push(`min_price=${state.minPrice}`);
  }

  if (state.maxPrice !== undefined) {
    query.push(`max_price=${state.maxPrice}`);
  }

  if (state.q) {
    query.push(`q=${encodeURIComponent(state.q)}`);
  }

  if (state.orderby !== DEFAULT_SORT) {
    query.push(`orderby=${state.orderby}`);
  }

  if (state.view === 'grid') {
    query.push('view=grid');
  } else if (state.view === 'list') {
    query.push('view=list');
  }

  if (extra?.page !== undefined && extra.page > 1) {
    query.push(`page=${extra.page}`);
  }

  return query.length > 0 ? `${base}?${query.join('&')}` : base;
}

export function hasActiveFilters(state: ListingState): boolean {
  return state.categories.length > 0 || state.brands.length > 0 || state.minPrice !== undefined || state.maxPrice !== undefined;
}
