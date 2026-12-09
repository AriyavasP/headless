'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CloseIcon } from '@/components/icons';
import { GROUP_OPTIONS, listingPath } from './listing-params';
import type { ListingState } from './listing-params';

type FilterOptionProps = {
  text: string;
  checked: boolean;
  onChange: () => void;
};

function FilterOption({ text, checked, onChange }: FilterOptionProps) {
  return (
    <label className="relative flex h-[26px] cursor-pointer items-center pl-[27px] text-[15px] font-normal text-navy">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        className={`absolute left-0 top-1/2 flex h-[18px] w-[18px] -translate-y-1/2 items-center justify-center rounded-[3px] border peer-focus-visible:ring-2 peer-focus-visible:ring-navy peer-focus-visible:ring-offset-2 ${
          checked ? 'border-navy bg-navy' : 'border-border bg-white'
        }`}
        aria-hidden="true"
      >
        {checked ? (
          <svg viewBox="0 0 12 10" className="h-[10px] w-[12px]" fill="none" aria-hidden="true">
            <path
              d="M1 5L4.5 8.5L11 1"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </span>
      <span>{text}</span>
    </label>
  );
}

type FilterSidebarProps = {
  state: ListingState;
  categories: { slug: string; name: string }[];
  brands: { slug: string; name: string }[];
};

export default function FilterSidebar({ state, categories, brands }: FilterSidebarProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(true);
  const [brandsOpen, setBrandsOpen] = useState(true);
  const [draftCategories, setDraftCategories] = useState<string[]>(state.categories);
  const [draftBrands, setDraftBrands] = useState<string[]>(state.brands);
  const [draftGroup, setDraftGroup] = useState<ListingState['group']>(state.group);
  const [draftMin, setDraftMin] = useState<string>(state.minPrice?.toString() ?? '');
  const [draftMax, setDraftMax] = useState<string>(state.maxPrice?.toString() ?? '');
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  const closeFilters = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    setDraftCategories(state.categories);
    setDraftBrands(state.brands);
    setDraftGroup(state.group);
    setDraftMin(state.minPrice?.toString() ?? '');
    setDraftMax(state.maxPrice?.toString() ?? '');
  }, [state.categories, state.brands, state.group, state.minPrice, state.maxPrice]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const handleOpen = () => {
      const active = document.activeElement;
      openerRef.current = active instanceof HTMLElement ? active : null;
      setOpen(true);
    };

    window.addEventListener('rea:open-filters', handleOpen);
    return () => window.removeEventListener('rea:open-filters', handleOpen);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeFilters();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, closeFilters]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      closeButtonRef.current?.focus();
      return;
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      openerRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const toggleCategory = (slug: string) => {
    setDraftCategories((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug],
    );
  };

  const toggleBrand = (slug: string) => {
    setDraftBrands((current) =>
      current.includes(slug)
        ? current.filter((item) => item !== slug)
        : [...current, slug],
    );
  };

  const handleApply = () => {
    closeFilters();
    const toPrice = (value: string) => (/^\d{1,7}$/.test(value.trim()) ? Number(value.trim()) : undefined);
    let minPrice = toPrice(draftMin);
    let maxPrice = toPrice(draftMax);
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      [minPrice, maxPrice] = [maxPrice, minPrice];
    }
    router.push(
      listingPath({ ...state, categories: draftCategories, brands: draftBrands, group: draftGroup, minPrice, maxPrice }),
    );
  };

  const handleClear = () => {
    setDraftCategories([]);
    setDraftBrands([]);
    setDraftGroup('');
    setDraftMin('');
    setDraftMax('');
    closeFilters();
    router.push(listingPath({ ...state, categories: [], brands: [], group: '', minPrice: undefined, maxPrice: undefined }));
  };

  return (
    <>
      <button
        type="button"
        aria-label="ปิดตัวกรอง"
        aria-hidden={!open}
        onClick={closeFilters}
        tabIndex={open ? 0 : -1}
        className={`fixed inset-0 z-[69] bg-black/50 transition-opacity duration-300 ease-[ease] lg:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        aria-label="ตัวกรองสินค้า"
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        inert={!open && !isDesktop}
        className={`fixed left-0 top-0 z-[70] h-[100dvh] w-[min(360px,88vw)] overflow-y-auto bg-white p-[20px] transition-transform duration-300 ease-[ease] ${
          open ? 'translate-x-0' : '-translate-x-full'
        } lg:sticky lg:top-[100px] lg:left-auto lg:z-auto lg:h-auto lg:w-[270px] lg:translate-x-0 lg:self-start lg:max-h-[calc(100dvh-130px)] lg:overflow-y-auto lg:overscroll-contain lg:bg-transparent lg:p-0 lg:transition-none`}
      >
        <div className="mb-[20px] flex items-center justify-between lg:hidden">
          <h2 className="font-head text-[18px] font-semibold text-navy">ตัวกรอง</h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeFilters}
            aria-label="ปิดตัวกรอง"
            className="flex h-[44px] w-[44px] items-center justify-center text-navy"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div>
          <div className="flex items-center justify-between pb-[20px]">
            <h3 className="font-head text-[16px] font-semibold text-navy">หมวดหมู่</h3>
            <button
              type="button"
              onClick={() => setCategoriesOpen((value) => !value)}
              aria-expanded={categoriesOpen}
              aria-label={categoriesOpen ? 'ย่อหมวดหมู่' : 'ขยายหมวดหมู่'}
              className="flex h-6 w-6 items-center justify-center text-navy"
            >
              {categoriesOpen ? (
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                  <line x1="4" y1="8" x2="12" y2="8" stroke="currentColor" strokeWidth="1" />
                </svg>
              ) : (
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                  <line x1="4" y1="8" x2="12" y2="8" stroke="currentColor" strokeWidth="1" />
                  <line x1="8" y1="4" x2="8" y2="12" stroke="currentColor" strokeWidth="1" />
                </svg>
              )}
            </button>
          </div>

          {categoriesOpen ? (
            <div className="space-y-[9px]">
              {categories.map((category) => (
                <FilterOption
                  key={category.slug}
                  text={category.name}
                  checked={draftCategories.includes(category.slug)}
                  onChange={() => toggleCategory(category.slug)}
                />
              ))}
            </div>
          ) : null}

          {brands.length > 0 ? (
            <>
              <div className="my-[28px] border-t border-border" />

              <div className="flex items-center justify-between pb-[20px]">
                <h3 className="font-head text-[16px] font-semibold text-navy">แบรนด์</h3>
                <button
                  type="button"
                  onClick={() => setBrandsOpen((value) => !value)}
                  aria-expanded={brandsOpen}
                  aria-label={brandsOpen ? 'ย่อแบรนด์' : 'ขยายแบรนด์'}
                  className="flex h-6 w-6 items-center justify-center text-navy"
                >
                  {brandsOpen ? (
                    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                      <line x1="4" y1="8" x2="12" y2="8" stroke="currentColor" strokeWidth="1" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
                      <line x1="4" y1="8" x2="12" y2="8" stroke="currentColor" strokeWidth="1" />
                      <line x1="8" y1="4" x2="8" y2="12" stroke="currentColor" strokeWidth="1" />
                    </svg>
                  )}
                </button>
              </div>

              {brandsOpen ? (
                <div className="space-y-[9px]">
                  {brands.map((brand) => (
                    <FilterOption
                      key={brand.slug}
                      text={brand.name}
                      checked={draftBrands.includes(brand.slug)}
                      onChange={() => toggleBrand(brand.slug)}
                    />
                  ))}
                </div>
              ) : null}
            </>
          ) : null}

          <div className="mt-[40px]">
            <p className="mb-3 text-[16px] font-semibold text-navy">ช่วงราคา (บาท)</p>
            <div className="flex items-center gap-3">
              <input
                type="text"
                inputMode="numeric"
                aria-label="ราคาต่ำสุด"
                placeholder="ต่ำสุด"
                value={draftMin}
                onChange={(event) => setDraftMin(event.target.value.replace(/\D/g, '').slice(0, 7))}
                className="h-[45px] w-full rounded-pill border border-border bg-white px-4 text-[14px] text-navy"
              />
              <span aria-hidden="true" className="text-body">-</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="ราคาสูงสุด"
                placeholder="สูงสุด"
                value={draftMax}
                onChange={(event) => setDraftMax(event.target.value.replace(/\D/g, '').slice(0, 7))}
                className="h-[45px] w-full rounded-pill border border-border bg-white px-4 text-[14px] text-navy"
              />
            </div>
          </div>

          <div className="relative mt-[40px]">
            <select
              name="products_group"
              value={draftGroup}
              onChange={(event) => setDraftGroup(event.target.value as ListingState['group'])}
              className="h-[50px] w-full appearance-none rounded-pill border border-border bg-white px-5 pr-12 text-[14px] text-navy"
            >
              {GROUP_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <svg
              viewBox="0 0 20 20"
              className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M5 7.5L10 12.5L15 7.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="mt-[40px] flex items-center justify-between">
            <button
              type="button"
              onClick={handleClear}
              className="text-[16px] font-semibold text-navy underline underline-offset-4"
            >
              ล้างค่าทั้งหมด
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="inline-flex h-[45px] items-center justify-center rounded-pill bg-navy px-[35px] py-[14px] text-[15px] font-semibold text-white"
            >
              ตกลง
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
