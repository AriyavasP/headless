import { mapOfferedCoupon } from "@/lib/woocommerce/coupons";
import type { OfferedCoupon } from "@/lib/woocommerce/types";

const DEFAULT_BACKEND_URL = "http://localhost:8080";

type JsonRecord = Record<string, unknown>;

function backendUrl(path: string): string {
  const base = process.env.BACKEND_URL?.trim() || DEFAULT_BACKEND_URL;
  return new URL(path, base).toString();
}

function buildHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const apiKey = process.env.BACKEND_API_KEY;
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function parseAddress(data: unknown): Address | null {
  if (!isRecord(data)) return null;
  const required = [
    "first_name",
    "last_name",
    "address_1",
    "address_2",
    "city",
    "state",
    "postcode",
    "phone",
    "email",
  ];
  if (!required.every((key) => isString(data[key]))) return null;
  return {
    first_name: data.first_name as string,
    last_name: data.last_name as string,
    address_1: data.address_1 as string,
    address_2: data.address_2 as string,
    city: data.city as string,
    state: data.state as string,
    postcode: data.postcode as string,
    phone: data.phone as string,
    email: data.email as string,
  };
}

function parseOrderSummary(data: unknown): OrderSummary | null {
  if (!isRecord(data)) return null;
  const required = ["id", "number", "date", "status", "status_label", "item_count", "total_minor", "currency"];
  if (
    !isInteger(data.id) ||
    !isString(data.number) ||
    !isString(data.date) ||
    !isString(data.status) ||
    !isString(data.status_label) ||
    !isInteger(data.item_count) ||
    !isInteger(data.total_minor) ||
    !isString(data.currency)
  ) {
    return null;
  }
  return {
    id: data.id as number,
    number: data.number as string,
    date: data.date as string,
    status: data.status as string,
    status_label: data.status_label as string,
    item_count: data.item_count as number,
    total_minor: data.total_minor as number,
    currency: data.currency as string,
  };
}

function parseOrderLine(data: unknown): OrderLine | null {
  if (!isRecord(data)) return null;
  if (!isString(data.name) || !isInteger(data.quantity) || !isInteger(data.total_minor)) return null;
  if (data.image !== null && !isString(data.image)) return null;
  return {
    name: data.name as string,
    quantity: data.quantity as number,
    total_minor: data.total_minor as number,
    image: data.image as string | null,
  };
}

function parseOrderDetail(data: unknown): OrderDetail | null {
  const summary = parseOrderSummary(data);
  if (!summary || !isRecord(data)) return null;
  if (!Array.isArray(data.lines)) return null;
  const lines = data.lines.map(parseOrderLine);
  if (lines.some((line) => line === null)) return null;
  const billing = parseAddress(data.billing);
  const shipping = parseAddress(data.shipping);
  if (!billing || !shipping) return null;
  if (!isString(data.payment_method_title)) return null;
  const payKey =
    isString(data.pay_key) && /^wc_order_[A-Za-z0-9]{6,40}$/.test(data.pay_key)
      ? data.pay_key
      : null;
  return {
    ...summary,
    lines: lines as OrderLine[],
    billing,
    shipping,
    payment_method_title: data.payment_method_title as string,
    pay_key: payKey,
  };
}

function parseProfile(data: unknown): Profile | null {
  if (!isRecord(data)) return null;
  const required = ["first_name", "last_name", "display_name", "email"];
  if (!required.every((key) => isString(data[key]))) return null;
  if (data.birth_date !== null && !isString(data.birth_date)) return null;
  return {
    first_name: data.first_name as string,
    last_name: data.last_name as string,
    display_name: data.display_name as string,
    email: data.email as string,
    birth_date: data.birth_date as string | null,
  };
}

const OFFER_STATUSES = ["claimable", "claimed", "ineligible"] as const;

function isOfferStatus(value: unknown): value is CouponOfferStatus {
  return typeof value === "string" && (OFFER_STATUSES as readonly string[]).includes(value);
}

function isAllowedReason(
  value: unknown,
  allowed: readonly CouponOfferReason[],
): value is CouponOfferReason {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function parseCouponOffer(
  data: unknown,
  allowedReasons: readonly CouponOfferReason[],
  allowMonth: boolean,
): CouponOffer | null {
  if (!isRecord(data)) return null;
  const status = data.status;
  if (!isOfferStatus(status)) return null;
  const reason = data.reason;
  if (!isAllowedReason(reason, allowedReasons)) return null;
  const amount = data.amount;
  const minSpend = data.minSpend;
  if (!isNumber(amount) || !isNumber(minSpend)) return null;
  let month: number | undefined;
  if (data.month !== undefined) {
    if (!allowMonth || !isInteger(data.month) || data.month < 1 || data.month > 12) return null;
    month = data.month;
  }
  const offer: CouponOffer = {
    status,
    reason,
    amount,
    minSpend,
  };
  if (month !== undefined) {
    offer.month = month;
  }
  return offer;
}

const NEW_USER_REASONS: readonly CouponOfferReason[] = ["", "has_order", "legacy_active", "no_email"];
const BIRTHDAY_REASONS: readonly CouponOfferReason[] = ["", "no_order", "no_birth_date", "not_birth_month", "no_email"];

function parseMemberCoupons(data: unknown): MemberCoupons | null {
  if (!isRecord(data)) return null;
  if (!Array.isArray(data.items)) return null;
  const items: OfferedCoupon[] = [];
  for (const raw of data.items) {
    try {
      items.push(mapOfferedCoupon(raw));
    } catch {
      return null;
    }
  }
  const newUser = parseCouponOffer(data.newUser, NEW_USER_REASONS, false);
  if (!newUser) return null;
  const birthday = parseCouponOffer(data.birthday, BIRTHDAY_REASONS, true);
  if (!birthday) return null;
  return { items, newUser, birthday };
}

type AccountErrorCode = "unauthorized" | "not_found" | "invalid" | "wrong_password" | "email_taken" | "unavailable";

async function request<T>(
  token: string,
  path: string,
  init: RequestInit = {},
  parse: (data: unknown) => T | null,
): Promise<AccountResult<T>> {
  if (!token) {
    return { ok: false, code: "unauthorized" };
  }

  const startedAt = performance.now();
  let status: number | "error" = "error";

  try {
    const response = await fetch(backendUrl(path), {
      ...init,
      headers: buildHeaders({
        "Session-Token": token,
        ...(init.headers as Record<string, string> | undefined),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    status = response.status;

    if (response.status === 401) {
      return { ok: false, code: "unauthorized" };
    }
    if (response.status === 404) {
      return { ok: false, code: "not_found" };
    }
    if (response.status === 422) {
      const body = await readJson(response);
      const field = isRecord(body) && isString(body.field) ? body.field : undefined;
      return { ok: false, code: "invalid", field };
    }
    if (response.status === 403) {
      return { ok: false, code: "wrong_password" };
    }
    if (response.status === 409) {
      return { ok: false, code: "email_taken" };
    }
    if (!response.ok) {
      return { ok: false, code: "unavailable" };
    }

    const data = parse(await readJson(response));
    if (data === null) {
      return { ok: false, code: "unavailable" };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, code: "unavailable" };
  } finally {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[rea-timing] ${init.method ?? "GET"} ${path} ${status} ${Math.round(performance.now() - startedAt)}ms`);
    }
  }
}

export type Address = {
  first_name: string;
  last_name: string;
  address_1: string;
  address_2: string;
  city: string;
  state: string;
  postcode: string;
  phone: string;
  email: string;
};

export type OrderSummary = {
  id: number;
  number: string;
  date: string;
  status: string;
  status_label: string;
  item_count: number;
  total_minor: number;
  currency: string;
};

export type OrderLine = {
  name: string;
  quantity: number;
  total_minor: number;
  image: string | null;
};

export type OrderDetail = OrderSummary & {
  lines: OrderLine[];
  billing: Address;
  shipping: Address;
  payment_method_title: string;
  pay_key: string | null;
};

export type Profile = {
  first_name: string;
  last_name: string;
  display_name: string;
  email: string;
  birth_date: string | null;
};

export type CouponOfferStatus = "claimable" | "claimed" | "ineligible";
export type CouponOfferReason =
  | ""
  | "has_order"
  | "legacy_active"
  | "no_email"
  | "no_order"
  | "no_birth_date"
  | "not_birth_month";

export type CouponOffer = {
  status: CouponOfferStatus;
  reason: CouponOfferReason;
  amount: number;
  minSpend: number;
  month?: number;
};

export type MemberCoupons = {
  items: OfferedCoupon[];
  newUser: CouponOffer;
  birthday: CouponOffer;
};

export type AccountResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: AccountErrorCode; field?: string };

export async function fetchOrders(
  token: string,
  page: number,
): Promise<AccountResult<{ items: OrderSummary[]; total: number; total_pages: number }>> {
  return request(token, `/api/account/orders?page=${page}&per_page=10`, { method: "GET" }, (data) => {
    if (!isRecord(data)) return null;
    if (!Array.isArray(data.items)) return null;
    const items = data.items.map(parseOrderSummary);
    if (items.some((item) => item === null)) return null;
    if (!isInteger(data.total) || !isInteger(data.total_pages)) return null;
    return {
      items: items as OrderSummary[],
      total: data.total as number,
      total_pages: data.total_pages as number,
    };
  });
}

export async function fetchOrder(token: string, id: number): Promise<AccountResult<OrderDetail>> {
  return request(token, `/api/account/orders/${id}`, { method: "GET" }, parseOrderDetail);
}

export async function fetchAddresses(
  token: string,
): Promise<AccountResult<{ billing: Address; shipping: Address }>> {
  return request(token, "/api/account/addresses", { method: "GET" }, (data) => {
    if (!isRecord(data)) return null;
    const billing = parseAddress(data.billing);
    const shipping = parseAddress(data.shipping);
    if (!billing || !shipping) return null;
    return { billing, shipping };
  });
}

export async function saveAddress(
  token: string,
  kind: "billing" | "shipping",
  address: Address,
): Promise<AccountResult<{ billing: Address; shipping: Address }>> {
  return request(
    token,
    `/api/account/addresses/${kind}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(address),
    },
    (data) => {
      if (!isRecord(data)) return null;
      const billing = parseAddress(data.billing);
      const shipping = parseAddress(data.shipping);
      if (!billing || !shipping) return null;
      return { billing, shipping };
    },
  );
}

export async function fetchProfile(token: string): Promise<AccountResult<Profile>> {
  return request(token, "/api/account/profile", { method: "GET" }, parseProfile);
}

export async function saveProfile(
  token: string,
  input: Profile & { current_password?: string; new_password?: string },
): Promise<AccountResult<Profile>> {
  return request(
    token,
    "/api/account/profile",
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    parseProfile,
  );
}

export async function fetchMemberCoupons(token: string): Promise<AccountResult<MemberCoupons>> {
  return request(token, "/api/account/coupons", { method: "GET" }, parseMemberCoupons);
}

export async function claimMemberCoupon(
  token: string,
  type: "newuser" | "birthday",
): Promise<AccountResult<{ claimed: boolean }>> {
  return request(
    token,
    "/api/account/coupons/claim",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type }),
    },
    (data) => {
      if (!isRecord(data) || typeof data.claimed !== "boolean") return null;
      return { claimed: data.claimed };
    },
  );
}
