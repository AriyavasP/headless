'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ChangeEvent } from 'react';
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
    <svg width="14" height="13" viewBox="0 0 14 13" fill="none" aria-hidden="true">
      <path
        d="M1 1.5H13L8.5 6.75V12L5.5 10.5V6.75L1 1.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
      <path
        d="M1 1L5 5L9 1"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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
    <svg width="20" height="15" viewBox="0 0 20 15" fill="none" aria-hidden="true">
      <circle cx="1.5" cy="2" r="1.5" fill="currentColor" />
      <rect x="5" y="1" width="15" height="2" rx="1" fill="currentColor" />
      <circle cx="1.5" cy="7.5" r="1.5" fill="currentColor" />
      <rect x="5" y="6.5" width="15" height="2" rx="1" fill="currentColor" />
      <circle cx="1.5" cy="13" r="1.5" fill="currentColor" />
      <rect x="5" y="12" width="15" height="2" rx="1" fill="currentColor" />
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
        className="flex items-center gap-[6px] rounded-[3px] border border-navy px-[12px] py-[8px] text-[15px] text-navy lg:hidden"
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
        className="inline-flex items-center gap-[6px] rounded-[3px] border border-navy bg-navy px-[12px] py-[8px] text-[15px] text-white lg:hidden"
      >
        <FunnelIcon />
        {FILTER_LABEL}
      </button>

      <div className="flex flex-1 items-center justify-center lg:hidden">
        <SortControl state={state} onChange={handleSortChange} />
      </div>

      <div className="hidden flex-1 lg:block" />

      <div className="flex items-center gap-[15px]">
        <Link
          href={listingPath({ ...state, view: 'grid' })}
          aria-label={GRID_ARIA_LABEL}
          aria-current={state.view === 'grid' ? 'page' : undefined}
          className={state.view === 'grid' ? 'text-navy' : 'text-slate-edge'}
        >
          <GridIcon />
        </Link>
        <Link
          href={listingPath({ ...state, view: 'list' })}
          aria-label={LIST_ARIA_LABEL}
          aria-current={state.view === 'list' ? 'page' : undefined}
          className={state.view === 'list' ? 'text-navy' : 'text-slate-edge'}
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
