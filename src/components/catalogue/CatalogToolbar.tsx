'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ChangeEvent } from 'react';
import { announceNavigation } from '@/components/shell/navigation-events';
import {
  listingPath,
  SORT_OPTIONS,
  type ListingState,
  type SortKey,
} from '@/components/catalogue/listing-params';

const FILTER_LABEL = 'Filter';
const FILTER_EVENT = 'rea:open-filters';
const SORT_LABEL = 'เรียงลำดับ:';
const SORT_ARIA_LABEL = 'เรียงลำดับสินค้า';
const GRID_ARIA_LABEL = 'มุมมองตาราง';
const LIST_ARIA_LABEL = 'มุมมองรายการ';

const SORT_SHORT_LABELS: Record<SortKey, string> = {
  popularity: 'ความนิยม',
  date: 'ล่าสุด',
  price: 'ราคา: ต่ำไปสูง',
  'price-desc': 'ราคา: สูงไปต่ำ',
  'date-asc': 'เก่าไปใหม่',
};

function FunnelIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 13" fill="none" aria-hidden="true">
      <path
        fill="currentColor"
        d="M11.58 1.5H2.42l3.855 4.553a.474.474 0 0 1 .096.191.482.482 0 0 1 .041.192v3.459l1.176.574V6.436c0-.073.009-.142.027-.206a.72.72 0 0 1 .11-.177L11.58 1.5ZM12.838.338c.064 0 .128.014.191.04.064.02.123.051.178.097.128.1.196.232.205.396a.533.533 0 0 1-.137.424L8.75 6.655v4.757a.695.695 0 0 1-.014.137.587.587 0 0 1-.383.424.598.598 0 0 1-.45-.041L5.577 10.77a.597.597 0 0 1-.246-.205.648.648 0 0 1-.082-.315V6.654L.725 1.294a.719.719 0 0 1-.11-.177.743.743 0 0 1-.027-.205.54.54 0 0 1 .164-.396.563.563 0 0 1 .41-.178h11.676Z"
      />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 7" fill="currentColor" aria-hidden="true">
      <path d="M0.738281 1.23813L6.23828 6.73813L11.7383 1.23813L10.762 0.261879L6.23828 4.78563L1.71453 0.261879L0.738281 1.23813Z" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg width="15" height="16" viewBox="0 0 15 16" fill="none" aria-hidden="true">
      <rect x="0.75" y="0.75" width="5.5" height="6" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8.75" y="0.75" width="5.5" height="6" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="0.75" y="9.25" width="5.5" height="6" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8.75" y="9.25" width="5.5" height="6" rx="0.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 14" fill="none" aria-hidden="true">
      <path
        fill="currentColor"
        d="M2.073 4a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM2.073 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM2.073 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM19.073 2a1 1 0 0 1-1 1h-12a1 1 0 0 1 0-2h12a1 1 0 0 1 1 1ZM19.073 7a1 1 0 0 1-1 1h-12a1 1 0 0 1 0-2h12a1 1 0 0 1 1 1ZM19.073 12a1 1 0 0 1-1 1h-12a1 1 0 0 1 0-2h12a1 1 0 0 1 1 1Z"
      />
    </svg>
  );
}

type SortControlProps = {
  state: ListingState;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
};

function SortControl({ state, onChange }: SortControlProps) {
  const currentSortLabel = SORT_SHORT_LABELS[state.orderby];

  return (
    <div className="relative flex items-center">
      <div
        aria-hidden="true"
        className="flex items-center gap-[5px] rounded-[3px] border border-navy px-[11px] py-[7px] text-[15px] font-medium leading-[15px] text-ink lg:hidden"
      >
        <span>{SORT_LABEL}</span>
        <ChevronDownIcon />
      </div>
      <div
        aria-hidden="true"
        className="hidden items-center gap-[20px] text-[15px] text-navy lg:flex"
      >
        <span className="font-normal">{SORT_LABEL}</span>
        <span className="flex items-center gap-[20px] font-medium">
          {currentSortLabel}
          <ChevronDownIcon />
        </span>
      </div>
      <select
        aria-label={SORT_ARIA_LABEL}
        value={state.orderby}
        onChange={onChange}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function CatalogToolbar({ state }: { state: ListingState }) {
  const router = useRouter();

  const handleSortChange = (event: ChangeEvent<HTMLSelectElement>) => {
    announceNavigation();
    router.push(listingPath({ ...state, orderby: event.target.value as SortKey }));
  };

  const handleOpenFilters = () => {
    window.dispatchEvent(new CustomEvent(FILTER_EVENT));
  };

  return (
    <div className="flex items-center gap-[10px] pb-[22px]">
      <button
        type="button"
        onClick={handleOpenFilters}
        className="inline-flex items-center gap-[5px] rounded-[3px] border border-navy bg-navy px-[11px] py-[7px] text-[15px] font-medium leading-[15px] text-white lg:hidden"
      >
        <FunnelIcon />
        {FILTER_LABEL}
      </button>

      <div className="flex items-center lg:hidden">
        <SortControl state={state} onChange={handleSortChange} />
      </div>

      <div className="flex-1" />

      <div className="flex items-center gap-[15px]">
        <Link
          href={listingPath({ ...state, view: 'grid' })}
          aria-label={GRID_ARIA_LABEL}
          aria-current={state.view === 'grid' ? 'page' : undefined}
          className={`${state.view === 'grid' ? 'text-navy' : 'text-slate-edge'} ${state.view === 'list' ? '' : 'hidden lg:block'}`}
        >
          <GridIcon />
        </Link>
        <Link
          href={listingPath({ ...state, view: 'list' })}
          aria-label={LIST_ARIA_LABEL}
          aria-current={state.view === 'list' ? 'page' : undefined}
          className={`${state.view === 'list' ? 'text-navy' : 'text-slate-edge'} ${state.view === 'list' ? 'hidden lg:block' : ''}`}
        >
          <ListIcon />
        </Link>
      </div>

      <div className="hidden flex-1 justify-end lg:flex">
        <SortControl state={state} onChange={handleSortChange} />
      </div>
    </div>
  );
}
