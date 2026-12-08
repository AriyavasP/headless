import type { Coupon } from "@/config/home";
import { MappingError, type OfferedCoupon } from "./types";

const THAI_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const BANGKOK_OFFSET_MS = 7 * 3600 * 1000;

/** Validates one raw item from /api/coupons. */
export function mapOfferedCoupon(raw: unknown): OfferedCoupon {
  const r = raw as Record<string, unknown> | null;
  const ok =
    r !== null &&
    typeof r === "object" &&
    typeof r.id === "number" &&
    typeof r.code === "string" &&
    r.code !== "" &&
    typeof r.name === "string" &&
    r.name !== "" &&
    typeof r.discountType === "string" &&
    typeof r.amount === "number" &&
    typeof r.minSpend === "number" &&
    (r.expiresAt === null || (typeof r.expiresAt === "string" && !Number.isNaN(Date.parse(r.expiresAt))));
  if (!ok) throw new MappingError(`coupon: unexpected shape ${JSON.stringify(raw)?.slice(0, 80)}`);
  return r as unknown as OfferedCoupon;
}

/** Coupons that have not expired at `now` (the server filters too; this guards against a stale cache). */
export function stillValid(list: OfferedCoupon[], now: Date = new Date()): OfferedCoupon[] {
  return list.filter((c) => c.expiresAt === null || Date.parse(c.expiresAt) > now.getTime());
}

const money = (n: number) => `฿${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n)}`;

/** "ใช้ได้ถึง 31 ธ.ค. 26": the last valid day in Bangkok time, year as two digits like the live page copy. */
function thaiExpiry(iso: string): string {
  const d = new Date(Date.parse(iso) + BANGKOK_OFFSET_MS);
  const year = String(d.getUTCFullYear() % 100).padStart(2, "0");
  return `ใช้ได้ถึง ${d.getUTCDate()} ${THAI_MONTHS[d.getUTCMonth()]} ${year}`;
}

export function toCouponCard(c: OfferedCoupon, subtitle: string): Coupon {
  return {
    title: c.name,
    subtitle,
    value: c.discountType === "percent" ? `${c.amount}%` : money(c.amount),
    minSpend: `ขั้นต่ำ ${money(c.minSpend)}`,
    expiry: c.expiresAt ? thaiExpiry(c.expiresAt) : "",
  };
}
