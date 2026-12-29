import { provinceDisplayName } from "@/config/thProvinces";
import { readSessionToken } from "@/lib/auth/auth-session";
import {
  fetchOrders,
  fetchOrder,
  fetchAddresses,
  fetchProfile,
  fetchMemberCoupons,
  type Address,
  type OrderSummary,
  type OrderDetail as BackendOrderDetail,
  type CouponOffer,
  type MemberCoupons,
} from "@/lib/auth/account-backend";
import { fetchCollectedCoupons } from "@/lib/auth/collected-backend";
import { getWooClient } from "@/lib/woocommerce";
import { stillValid } from "@/lib/woocommerce/coupons";
import type { OfferedCoupon } from "@/lib/woocommerce/types";
import { mergeCoupons } from "./coupon-merge";
import { formatPostDate } from "@/lib/formatDate";
import { orderStatusLabel } from "@/lib/account/order-status";

export type AccountOrder = {
  id: number;
  number: string;
  date: string;
  status: string;
  items: number;
  total: number;
};

export type AccountCoupon = {
  id: string;
  code: string;
  value: string;
  minSpend: string;
  title: string;
  expiry: string;
};
export type AccountAddress = {
  kind: "billing" | "shipping";
  title: string;
  lines: string[];
  rows?: { label: string; value: string }[];
};
export type SavedCheckoutAddress = {
  id: "shipping" | "billing";
  title: string;
  firstName: string;
  lastName: string;
  address1: string;
  subdistrict: string;
  district: string;
  province: string;
  postcode: string;
  phone: string;
  email: string;
};
export type AccountProfile = {
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  birthDate: string | null;
};
export type AddressDetail = {
  firstName: string;
  lastName: string;
  address1: string;
  address2: string;
  district: string;
  province: string;
  postcode: string;
  phone: string;
  email: string;
};

export type OrderLine = {
  name: string;
  quantity: number;
  total_minor: number;
  image: string | null;
};

export type OrderDetail = {
  id: number;
  number: string;
  date: string;
  status: string;
  items: number;
  total: number;
  lines: OrderLine[];
  billing: AccountAddress;
  shipping: AccountAddress;
  paymentMethodTitle: string;
  payKey: string | null;
};

function mapAddressToLines(address: Address): string[] {
  return [
    `${address.first_name} ${address.last_name}`,
    address.address_1,
    address.address_2,
    address.city,
    provinceDisplayName(address.state),
    address.postcode,
  ];
}

function mapAddressToRows(address: Address): { label: string; value: string }[] {
  return [
    { label: "ชื่อ", value: `${address.first_name} ${address.last_name}`.trim() },
    { label: "ที่อยู่", value: address.address_1 },
    { label: "แขวง / ตำบล", value: address.address_2 },
    { label: "เขต / อำเภอ", value: address.city },
    { label: "จังหวัด", value: provinceDisplayName(address.state) },
    { label: "รหัสไปรษณีย์", value: address.postcode },
    { label: "โทรศัพท์", value: address.phone },
    { label: "อีเมล", value: address.email },
  ].filter((row) => row.value.trim() !== "");
}

function mapAddressToDetail(address: Address): AddressDetail {
  return {
    firstName: address.first_name,
    lastName: address.last_name,
    address1: address.address_1,
    address2: address.address_2,
    district: address.city,
    // WooCommerce labels provinces in English; the edit form's select only has Thai names.
    province: provinceDisplayName(address.state),
    postcode: address.postcode,
    phone: address.phone,
    email: address.email,
  };
}

function mapOrderSummary(order: OrderSummary): AccountOrder {
  return {
    id: order.id,
    number: order.number,
    date: formatPostDate(order.date),
    status: orderStatusLabel(order.status, order.status_label),
    items: order.item_count,
    total: order.total_minor / 100,
  };
}

export async function getOrders(): Promise<AccountOrder[]> {
  const token = await readSessionToken();
  if (!token) return [];
  const result = await fetchOrders(token, 1);
  if (!result.ok) return [];
  return result.data.items.map(mapOrderSummary);
}

export type CouponPage = {
  coupons: AccountCoupon[];
  offers: { newUser: CouponOffer; birthday: CouponOffer } | null;
};

async function loadCollectedCoupons(token: string): Promise<OfferedCoupon[]> {
  try {
    const collectedCodes = await fetchCollectedCoupons(token);
    if (collectedCodes === null) return [];

    const shopCoupons = stillValid(await getWooClient().listCoupons());
    const collectedSet = new Set(collectedCodes.map((code) => code.toLowerCase()));

    return shopCoupons.filter((coupon) => collectedSet.has(coupon.code.toLowerCase()));
  } catch {
    return [];
  }
}

export async function getCouponPage(): Promise<CouponPage> {
  const token = await readSessionToken();
  if (!token) return { coupons: [], offers: null };

  let member: MemberCoupons | null = null;
  try {
    const result = await fetchMemberCoupons(token);
    if (result.ok) member = result.data;
  } catch {
    member = null;
  }

  const collected = await loadCollectedCoupons(token);
  const personal = member ? member.items : [];

  return {
    coupons: mergeCoupons(personal, collected),
    offers: member ? { newUser: member.newUser, birthday: member.birthday } : null,
  };
}

export async function getCoupons(): Promise<AccountCoupon[]> {
  const page = await getCouponPage();
  return page.coupons;
}

export async function getAddresses(): Promise<AccountAddress[]> {
  const token = await readSessionToken();
  if (!token) return [];
  const result = await fetchAddresses(token);
  if (!result.ok) return [];
  const { billing, shipping } = result.data;
  return [
    { kind: "billing", title: "ที่อยู่ในใบเสร็จ", lines: mapAddressToLines(billing), rows: mapAddressToRows(billing) },
    { kind: "shipping", title: "ที่อยู่จัดส่งสินค้า", lines: mapAddressToLines(shipping), rows: mapAddressToRows(shipping) },
  ];
}

export async function getCheckoutAddresses(): Promise<SavedCheckoutAddress[]> {
  const token = await readSessionToken();
  if (!token) return [];
  const result = await fetchAddresses(token);
  if (!result.ok) return [];

  const isValid = (address: Address) =>
    address.first_name.trim() !== "" &&
    address.address_1.trim() !== "" &&
    address.state.trim() !== "" &&
    /^\d{5}$/.test(address.postcode);

  const toSaved = (
    id: "shipping" | "billing",
    title: string,
    address: Address,
  ): SavedCheckoutAddress => ({
    id,
    title,
    firstName: address.first_name,
    lastName: address.last_name,
    address1: address.address_1,
    subdistrict: address.address_2,
    district: address.city,
    province: address.state,
    postcode: address.postcode,
    phone: address.phone,
    email: address.email,
  });

  const saved: SavedCheckoutAddress[] = [];
  let shipping: SavedCheckoutAddress | null = null;

  if (isValid(result.data.shipping)) {
    shipping = toSaved("shipping", "ที่อยู่จัดส่งสินค้า", result.data.shipping);
    saved.push(shipping);
  }

  if (isValid(result.data.billing)) {
    const billing = toSaved("billing", "ที่อยู่ในใบเสร็จ", result.data.billing);
    const sameAsShipping =
      shipping !== null &&
      billing.firstName === shipping.firstName &&
      billing.lastName === shipping.lastName &&
      billing.address1 === shipping.address1 &&
      billing.subdistrict === shipping.subdistrict &&
      billing.district === shipping.district &&
      billing.province === shipping.province &&
      billing.postcode === shipping.postcode &&
      billing.phone === shipping.phone &&
      billing.email === shipping.email;
    if (!sameAsShipping) saved.push(billing);
  }

  return saved;
}

export async function getProfile(displayName: string): Promise<AccountProfile> {
  const token = await readSessionToken();
  if (!token) {
    return { firstName: "", lastName: "", displayName, email: "", birthDate: null };
  }
  const result = await fetchProfile(token);
  if (!result.ok) {
    return { firstName: "", lastName: "", displayName, email: "", birthDate: null };
  }
  const profile = result.data;
  return {
    firstName: profile.first_name,
    lastName: profile.last_name,
    displayName: profile.display_name,
    email: profile.email,
    birthDate: profile.birth_date,
  };
}

export async function getAddressDetail(kind: "billing" | "shipping"): Promise<AddressDetail> {
  const token = await readSessionToken();
  if (!token) {
    return {
      firstName: "",
      lastName: "",
      address1: "",
      address2: "",
      district: "",
      province: "",
      postcode: "",
      phone: "",
      email: "",
    };
  }
  const result = await fetchAddresses(token);
  if (!result.ok) {
    return {
      firstName: "",
      lastName: "",
      address1: "",
      address2: "",
      district: "",
      province: "",
      postcode: "",
      phone: "",
      email: "",
    };
  }
  const address = kind === "billing" ? result.data.billing : result.data.shipping;
  return mapAddressToDetail(address);
}

export async function getOrderDetail(id: number): Promise<OrderDetail | null> {
  const token = await readSessionToken();
  if (!token) return null;
  const result = await fetchOrder(token, id);
  if (!result.ok) return null;
  const order = result.data;
  const billing: AccountAddress = {
    kind: "billing",
    title: "ที่อยู่ในใบเสร็จ",
    lines: mapAddressToLines(order.billing),
    rows: mapAddressToRows(order.billing),
  };
  const shipping: AccountAddress = {
    kind: "shipping",
    title: "ที่อยู่จัดส่งสินค้า",
    lines: mapAddressToLines(order.shipping),
    rows: mapAddressToRows(order.shipping),
  };
  return {
    id: order.id,
    number: order.number,
    date: formatPostDate(order.date),
    status: orderStatusLabel(order.status, order.status_label),
    items: order.item_count,
    total: order.total_minor / 100,
    lines: order.lines.map((line) => ({
      name: line.name,
      quantity: line.quantity,
      total_minor: line.total_minor,
      image: line.image,
    })),
    billing,
    shipping,
    paymentMethodTitle: order.payment_method_title,
    payKey: order.pay_key,
  };
}
