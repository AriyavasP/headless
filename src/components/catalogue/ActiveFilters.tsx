import Link from 'next/link';

import { hasActiveFilters, listingPath } from './listing-params';
import type { ListingState } from './listing-params';

const CLEAR_FILTERS_LABEL = 'ล้างค่า';
const REMOVE_FILTER_LABEL = 'ลบตัวกรอง';

type ActiveFiltersProps = {
  state: ListingState;
  names: Record<string, string>;
};

type FilterChip = {
  slug: string;
  type: 'category' | 'brand';
  name: string;
};

export default function ActiveFilters({ state, names }: ActiveFiltersProps) {
  if (!hasActiveFilters(state)) {
    return null;
  }

  const chips: FilterChip[] = [
    ...state.categories.map((slug) => ({
      slug,
      type: 'category' as const,
      name: names[slug] ?? slug,
    })),
    ...state.brands.map((slug) => ({
      slug,
      type: 'brand' as const,
      name: names[slug] ?? slug,
    })),
  ];

  return (
    <div className="flex flex-wrap items-center gap-[20px] pb-[28px]">
      <div className="flex flex-wrap items-center gap-x-[25px] gap-y-[20px]">
        {chips.map((chip) => {
          const nextState =
            chip.type === 'category'
              ? { ...state, categories: state.categories.filter((value) => value !== chip.slug) }
              : { ...state, brands: state.brands.filter((value) => value !== chip.slug) };

          return (
            <div key={`${chip.type}-${chip.slug}`} className="flex items-center gap-[6px]">
              <span className="text-base font-semibold text-ink">{chip.name}</span>
              <Link
                href={listingPath(nextState)}
                aria-label={`${REMOVE_FILTER_LABEL} ${chip.name}`}
                className="flex h-6 w-6 items-center justify-center text-ink"
              >
                <svg
                  width="10"
                  height="10"
                  viewBox="0 0 10 10"
                  fill="none"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M1 1L9 9M9 1L1 9" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
                </svg>
              </Link>
            </div>
          );
        })}
      </div>
      <Link
        href={listingPath({ ...state, categories: [], brands: [] })}
        className="inline-flex h-[39px] items-center justify-center rounded-[5px] bg-navy px-[20px] py-[11px] text-base font-normal leading-[17px] text-white"
      >
        {CLEAR_FILTERS_LABEL}
      </Link>
    </div>
  );
}
