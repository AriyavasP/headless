import { describe, expect, it } from 'vitest';

import { applyToCheckedDays, DEFAULT_BUSINESS_HOURS, isInvalidRange } from './BusinessHours';

describe('business hours helpers', () => {
  it('copies the first checked day to other checked days only', () => {
    const rows = DEFAULT_BUSINESS_HOURS.map((r) => ({ ...r }));
    rows[0].open = '10:00';
    rows[0].close = '16:00';
    const next = applyToCheckedDays(rows);
    expect(next[1]).toMatchObject({ open: '10:00', close: '16:00' });
    expect(next[5]).toMatchObject({ enabled: false, open: '09:00', close: '18:00' });
  });

  it('flags close time that is not after open time', () => {
    expect(isInvalidRange({ day: 'x', enabled: true, open: '10:00', close: '09:00' })).toBe(true);
    expect(isInvalidRange({ day: 'x', enabled: false, open: '10:00', close: '09:00' })).toBe(false);
  });
});
