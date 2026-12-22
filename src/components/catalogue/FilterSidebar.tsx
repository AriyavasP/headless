'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { CloseIcon } from '@/components/icons';
import { announceNavigation } from '@/components/shell/navigation-events';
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
  const [groupOpen, setGroupOpen] = useState(false);
  const [activeGroupIndex, setActiveGroupIndex] = useState(0);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const groupWrapperRef = useRef<HTMLDivElement>(null);
  const groupTriggerRef = useRef<HTMLButtonElement>(null);

  const closeFilters = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    setDraftCategories(state.categories);
    setDraftBrands(state.brands);
    setDraftGroup(state.group);
  }, [state.categories, state.brands, state.group]);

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

  useEffect(() => {
    if (!groupOpen) {
      return;
    }

    const handleMouseDown = (event: MouseEvent) => {
      if (groupWrapperRef.current && !groupWrapperRef.current.contains(event.target as Node)) {
        setGroupOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [groupOpen]);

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

  const selectedGroupLabel =
    GROUP_OPTIONS.find((option) => option.value === draftGroup)?.label ??
    GROUP_OPTIONS[0]?.label ??
    '';

  const selectGroup = (value: ListingState['group']) => {
    setDraftGroup(value);
    setGroupOpen(false);
    groupTriggerRef.current?.focus();
  };

  const handleGroupToggle = () => {
    if (groupOpen) {
      setGroupOpen(false);
      return;
    }

    const selectedIndex = GROUP_OPTIONS.findIndex((option) => option.value === draftGroup);
    setActiveGroupIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setGroupOpen(true);
  };

  const handleGroupKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && groupOpen) {
      event.preventDefault();
      event.stopPropagation();
      setGroupOpen(false);
      groupTriggerRef.current?.focus();
      return;
    }

    if (event.key === 'Tab' && groupOpen) {
      setGroupOpen(false);
      return;
    }

    if (!groupOpen) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const selectedIndex = GROUP_OPTIONS.findIndex((option) => option.value === draftGroup);
        setActiveGroupIndex(selectedIndex >= 0 ? selectedIndex : 0);
        setGroupOpen(true);
      }
      return;
    }

    if (!GROUP_OPTIONS.length) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveGroupIndex((current) => (current + 1) % GROUP_OPTIONS.length);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveGroupIndex((current) => (current - 1 + GROUP_OPTIONS.length) % GROUP_OPTIONS.length);
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const option = GROUP_OPTIONS[activeGroupIndex];
      if (option) {
        selectGroup(option.value);
      }
    }
  };

  const handleApply = () => {
    closeFilters();
    announceNavigation();
    router.push(
      listingPath({ ...state, categories: draftCategories, brands: draftBrands, group: draftGroup }),
    );
  };

  const handleClear = () => {
    setDraftCategories([]);
    setDraftBrands([]);
    setDraftGroup('');
    closeFilters();
    announceNavigation();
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
        } lg:sticky lg:top-[100px] lg:left-auto lg:z-auto lg:h-auto lg:w-[270px] lg:translate-x-0 lg:self-start lg:overflow-visible lg:bg-transparent lg:p-0 lg:transition-none`}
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

          <div className="my-[28px] border-t border-border" />

          <div ref={groupWrapperRef} className="relative" onKeyDown={handleGroupKeyDown}>
            <button
              ref={groupTriggerRef}
              type="button"
              aria-haspopup="listbox"
              aria-expanded={groupOpen}
              onClick={handleGroupToggle}
              className={`relative h-[44px] w-full border bg-white px-4 pr-12 text-left text-[14px] text-navy transition-[border-radius,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                groupOpen
                  ? 'rounded-b-[22px] rounded-t-none border-navy'
                  : 'rounded-pill border-border delay-100'
              }`}
            >
              {selectedGroupLabel}
              <svg
                viewBox="0 0 20 20"
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy"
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
            </button>

            <ul
              role="listbox"
              aria-hidden={!groupOpen}
              className={`absolute bottom-full left-0 right-0 z-10 origin-bottom overflow-hidden rounded-t-[4px] border border-b-0 border-border bg-white transition-opacity ease-out ${
                groupOpen
                  ? 'opacity-100 duration-300 delay-[200ms]'
                  : 'pointer-events-none opacity-0 duration-150'
              }`}
            >
              {GROUP_OPTIONS.map((option, index) => {
                const isSelected = option.value === draftGroup;
                const isActive = index === activeGroupIndex;
                return (
                  <li
                    key={option.value}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveGroupIndex(index)}
                    onClick={() => selectGroup(option.value)}
                    style={{ transitionDelay: groupOpen ? `${220 + (GROUP_OPTIONS.length - 1 - index) * 60}ms` : '0ms' }}
                    className={`w-full cursor-pointer px-[21px] py-[7px] text-left text-[15px] text-navy transition-[opacity,transform,background-color] duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      groupOpen ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
                    } ${isSelected || isActive ? 'bg-hover-grey' : ''}`}
                  >
                    {option.label}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="my-[28px] border-t border-border" />

          <div className="flex items-center justify-between">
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
