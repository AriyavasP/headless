const MINOR_PER_MAJOR = 10 ** 2;
const integerFormat = new Intl.NumberFormat("en-US");

export function formatMoney(money: { amount: number; currency: string; minorUnit: number }): string {
  const { amount, currency, minorUnit } = money;
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`amount must be a non-negative safe integer, got ${amount}`);
  }
  if (currency !== "THB" || minorUnit !== 2) {
    throw new RangeError(`only THB with 2 decimals is supported, got ${currency} with ${minorUnit}`);
  }
  const whole = Math.floor(amount / MINOR_PER_MAJOR);
  const fraction = amount % MINOR_PER_MAJOR;
  return `฿${integerFormat.format(whole)}.${String(fraction).padStart(2, "0")}`;
}
