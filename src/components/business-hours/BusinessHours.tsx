'use client';

import { useId } from 'react';

export type DayHours = {
  day: string;
  enabled: boolean;
  open: string;
  close: string;
};

export const DEFAULT_BUSINESS_HOURS: DayHours[] = [
  'จันทร์',
  'อังคาร',
  'พุธ',
  'พฤหัสบดี',
  'ศุกร์',
  'เสาร์',
  'อาทิตย์',
].map((day, index) => ({ day, enabled: index < 5, open: '09:00', close: '18:00' }));

/** Copies the first checked day's hours onto every other checked day. */
export function applyToCheckedDays(hours: DayHours[]): DayHours[] {
  const source = hours.find((row) => row.enabled);
  if (!source) return hours;
  return hours.map((row) =>
    row.enabled ? { ...row, open: source.open, close: source.close } : row,
  );
}

export function isInvalidRange(row: DayHours): boolean {
  return row.enabled && Boolean(row.open) && Boolean(row.close) && row.close <= row.open;
}

type BusinessHoursProps = {
  value: DayHours[];
  onChange: (next: DayHours[]) => void;
};

const GRID_COLS =
  'sm:grid-cols-[minmax(140px,1fr)_130px_24px_130px]';

const timeInputClass =
  'block h-[40px] w-full min-w-0 rounded-[6px] border border-border bg-white px-3 text-[14px] text-navy ' +
  'transition-[background-color,color,border-color,opacity] duration-200 ' +
  'disabled:cursor-not-allowed disabled:bg-slate-bg disabled:text-navy/40 disabled:opacity-60 ' +
  'aria-[invalid=true]:border-red-500';

export default function BusinessHours({ value, onChange }: BusinessHoursProps) {
  const uid = useId();
  const hasChecked = value.some((row) => row.enabled);
  const invalidDays = value.filter(isInvalidRange).map((row) => row.day);

  const update = (index: number, patch: Partial<DayHours>) =>
    onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <fieldset className="w-full min-w-0">
      <legend className="mb-3 text-[15px] font-medium text-navy">วันและเวลาทำการ</legend>

      {/* Header uses the exact same columns as the rows, so everything lines up */}
      <div
        aria-hidden="true"
        className={`hidden items-center gap-x-3 px-1 pb-2 text-[13px] text-navy/60 sm:grid ${GRID_COLS}`}
      >
        <span>วัน</span>
        <span>เวลาเปิด</span>
        <span />
        <span>เวลาปิด</span>
      </div>

      <ul className="divide-y divide-border border-y border-border">
        {value.map((row, index) => {
          const invalid = isInvalidRange(row);
          const id = `${uid}-${index}`;
          return (
            <li
              key={row.day}
              className={`grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-1 py-3 sm:min-h-[56px] sm:py-2 ${GRID_COLS}`}
            >
              <label
                htmlFor={`${id}-check`}
                className="col-span-3 flex h-[26px] cursor-pointer items-center gap-[10px] text-[15px] text-navy sm:col-span-1"
              >
                <input
                  id={`${id}-check`}
                  type="checkbox"
                  checked={row.enabled}
                  onChange={(event) => update(index, { enabled: event.target.checked })}
                  className="h-[18px] w-[18px] shrink-0 accent-navy"
                />
                {row.day}
              </label>

              {/* Mobile-only labels keep a fixed height row so nothing jumps */}
              <div className="min-w-0">
                <label htmlFor={`${id}-open`} className="block h-[16px] text-[12px] leading-[16px] text-navy/60 sm:sr-only">
                  เวลาเปิด
                </label>
                <input
                  id={`${id}-open`}
                  type="time"
                  value={row.open}
                  disabled={!row.enabled}
                  aria-invalid={invalid}
                  onChange={(event) => update(index, { open: event.target.value })}
                  className={timeInputClass}
                />
              </div>

              <span
                aria-hidden="true"
                className={`self-end pb-[10px] text-center text-[13px] text-navy/60 transition-opacity duration-200 sm:self-center sm:pb-0 ${
                  row.enabled ? 'opacity-100' : 'opacity-40'
                }`}
              >
                ถึง
              </span>

              <div className="min-w-0">
                <label htmlFor={`${id}-close`} className="block h-[16px] text-[12px] leading-[16px] text-navy/60 sm:sr-only">
                  เวลาปิด
                </label>
                <input
                  id={`${id}-close`}
                  type="time"
                  value={row.close}
                  disabled={!row.enabled}
                  aria-invalid={invalid}
                  onChange={(event) => update(index, { close: event.target.value })}
                  className={timeInputClass}
                />
              </div>
            </li>
          );
        })}
      </ul>

      {/* Always rendered with reserved height so errors never push content */}
      <p role="alert" className="mt-2 min-h-[20px] text-[12px] leading-[20px] text-red-600">
        {invalidDays.length ? `เวลาปิดต้องหลังเวลาเปิด: ${invalidDays.join(', ')}` : ''}
      </p>

      <button
        type="button"
        disabled={!hasChecked}
        onClick={() => onChange(applyToCheckedDays(value))}
        className="mt-1 inline-flex h-[40px] items-center rounded-pill border border-navy px-5 text-[14px] text-navy transition-colors duration-200 hover:bg-slate-bg disabled:cursor-not-allowed disabled:border-border disabled:text-navy/40 disabled:hover:bg-transparent"
      >
        ใช้เวลาเดียวกันทั้งหมด
      </button>
    </fieldset>
  );
}
