import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SORT,
  LISTING_PAGE_SIZE,
  SORT_OPTIONS,
  hasActiveFilters,
  listingPath,
  parseListingState,
  type ListingState,
} from './listing-params';

const baseState: ListingState = {
  categories: [],
  brands: [],
  group: '',
  q: '',
  orderby: DEFAULT_SORT,
  view: 'default',
};

describe('listing params constants', () => {
  it('exposes the sort options and page size', () => {
    expect(SORT_OPTIONS.map((option) => option.value)).toEqual([
      'popularity',
      'date',
      'price',
      'price-desc',
      'date-asc',
    ]);
    expect(LISTING_PAGE_SIZE).toBe(16);
  });
});

describe('parseListingState', () => {
  it('uses parsing defaults', () => {
    expect(parseListingState({})).toEqual({
      categories: [],
      brands: [],
      group: '',
      q: '',
      orderby: DEFAULT_SORT,
      view: 'default',
    });

    expect(parseListingState({}, ['default-a'])).toEqual({
      categories: ['default-a'],
      brands: [],
      group: '',
      q: '',
      orderby: DEFAULT_SORT,
      view: 'default',
    });
  });

  it('cleans bad slugs, de-duplicates, and keeps order', () => {
    const state = parseListingState({
      categories: ' cat-a, Bad Slug, cat_b, -bad, cat-a, good-1 ',
      brands: ['brand-a, brand_b, brand-a, 123-brand'],
    });

    expect(state.categories).toEqual(['cat-a', 'good-1']);
    expect(state.brands).toEqual(['brand-a', '123-brand']);
  });

  it('trims q and limits it to 100 characters', () => {
    expect(parseListingState({ q: '  red shoes  ' }).q).toBe('red shoes');
    expect(parseListingState({ q: 'x'.repeat(101) }).q).toBe('x'.repeat(100));
  });

  it('limits each slug list to ten items', () => {
    const categories = Array.from({ length: 11 }, (_, index) => `cat-${index}`).join(',');
    const expected = Array.from({ length: 10 }, (_, index) => `cat-${index}`);

    expect(parseListingState({ categories }).categories).toEqual(expected);
  });

  it('falls back to the default sort for invalid values', () => {
    expect(parseListingState({ orderby: 'bogus' }).orderby).toBe(DEFAULT_SORT);
    expect(parseListingState({ orderby: 'price-desc' }).orderby).toBe('price-desc');
  });

  it('parses view values', () => {
    expect(parseListingState({ view: 'grid' }).view).toBe('grid');
    expect(parseListingState({ view: 'list' }).view).toBe('list');
    expect(parseListingState({ view: 'other' }).view).toBe('default');
    expect(parseListingState({}).view).toBe('default');
  });
});

describe('listingPath', () => {
  it('builds paths for zero, one, and multiple categories', () => {
    expect(listingPath(baseState)).toBe('/products/');
    expect(listingPath({ ...baseState, categories: ['category-a'] })).toBe(
      '/product-category/category-a/',
    );
    expect(listingPath({ ...baseState, categories: ['category-a', 'category-b'] })).toBe(
      '/products/?categories=category-a,category-b',
    );
  });

  it('adds brands, sort, view, and page in canonical order', () => {
    expect(
      listingPath(
        {
          categories: ['category-a', 'category-b'],
          brands: ['brand-a', 'brand-b'],
          group: '',
          q: '',
          orderby: 'price-desc',
          view: 'list',
        },
        { page: 3 },
      ),
    ).toBe(
      '/products/?categories=category-a,category-b&brands=brand-a,brand-b&orderby=price-desc&view=list&page=3',
    );
  });

  it('round trips view=grid and view=list', () => {
    expect(listingPath({ ...baseState, view: 'grid' })).toBe('/products/?view=grid');
    expect(listingPath(parseListingState({ view: 'grid' }))).toBe('/products/?view=grid');
    expect(listingPath(parseListingState({ view: 'list' }))).toBe('/products/?view=list');
    expect(listingPath(parseListingState({ view: 'other' }))).toBe('/products/');
    expect(listingPath(baseState)).toBe('/products/');
  });

  it('includes q in the query', () => {
    expect(listingPath({ ...baseState, q: 'red shoes' })).toBe('/products/?q=red%20shoes');
    expect(listingPath({ ...baseState, categories: ['category-a'], q: 'red' })).toBe(
      '/product-category/category-a/?q=red',
    );
  });

  it('omits page 1 and includes pages greater than 1', () => {
    expect(listingPath(baseState, { page: 1 })).toBe('/products/');
    expect(listingPath(baseState, { page: 3 })).toBe('/products/?page=3');
  });
});

describe('hasActiveFilters', () => {
  it('detects active categories and brands', () => {
    expect(hasActiveFilters(baseState)).toBe(false);
    expect(hasActiveFilters({ ...baseState, categories: ['category-a'] })).toBe(true);
    expect(hasActiveFilters({ ...baseState, brands: ['brand-a'] })).toBe(true);
    expect(hasActiveFilters({ ...baseState, q: 'red' })).toBe(false);
  });
});

describe('price range params', () => {
  it('parses, swaps and serializes min_price/max_price', () => {
    const state = parseListingState({ min_price: '500', max_price: '100' });
    expect(state.minPrice).toBe(100);
    expect(state.maxPrice).toBe(500);
    expect(listingPath(state)).toBe('/products/?min_price=100&max_price=500');
  });

  it('ignores invalid prices', () => {
    const state = parseListingState({ min_price: 'abc', max_price: '-5' });
    expect(state.minPrice).toBeUndefined();
    expect(state.maxPrice).toBeUndefined();
  });
});
