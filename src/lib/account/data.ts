import { readSessionToken } from "@/lib/auth/auth-session";
import {
  fetchOrders,
  fetchOrder,
  fetchAddresses,
  fetchProfile,
  type Address,
  type OrderSummary,
  type OrderDetail as BackendOrderDetail,
} from "@/lib/auth/account-backend";
import { formatPostDate } from "@/lib/formatDate";

export type AccountOrder = {
  id: number;
  number: string;
  date: string;
  status: string;
  items: number;
  total: number;
};

export type AccountCoupon = { id: string; value: string; minSpend: string; title: string; expiry: string };
export type AccountAddress = { kind: "billing" | "shipping"; title: string; lines: string[] };
export type AccountProfile = {
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  birthMonth: string | null;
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
};

function mapAddressToLines(address: Address): string[] {
  return [
    `${address.first_name} ${address.last_name}`,
    address.address_1,
    address.address_2,
    address.city,
    address.state,
    address.postcode,
  ];
}

function mapAddressToDetail(address: Address): AddressDetail {
  return {
    firstName: address.first_name,
    lastName: address.last_name,
    address1: address.address_1,
    address2: address.address_2,
    district: address.city,
    province: address.state,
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
    status: order.status_label,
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

export async function getCoupons(): Promise<AccountCoupon[]> {
  // Coupons are not connected to the backend yet.
  return [
    { id: "privilege", value: "฿150", minSpend: "ขั้นต่ำ ฿2,500", title: "คูปอง Privilege Card", expiry: "ใช้ได้ถึง 31 มี.ค. 70" },
    { id: "returning", value: "฿300", minSpend: "ขั้นต่ำ ฿2,500", title: "คูปองลูกค้าเก่า", expiry: "ใช้ได้ถึง 31 ธ.ค. 69" },
  ];
}

export async function getAddresses(): Promise<AccountAddress[]> {
  const token = await readSessionToken();
  if (!token) return [];
  const result = await fetchAddresses(token);
  if (!result.ok) return [];
  const { billing, shipping } = result.data;
  return [
    { kind: "billing", title: "ที่อยู่ในใบเสร็จ", lines: mapAddressToLines(billing) },
    { kind: "shipping", title: "ที่อยู่จัดส่งสินค้า", lines: mapAddressToLines(shipping) },
  ];
}

export async function getProfile(displayName: string): Promise<AccountProfile> {
  const token = await readSessionToken();
  if (!token) {
    return { firstName: "", lastName: "", displayName, email: "", birthMonth: null };
  }
  const result = await fetchProfile(token);
  if (!result.ok) {
    return { firstName: "", lastName: "", displayName, email: "", birthMonth: null };
  }
  const profile = result.data;
  return {
    firstName: profile.first_name,
    lastName: profile.last_name,
    displayName: profile.display_name,
    email: profile.email,
    birthMonth: profile.birth_month,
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
  };
  const shipping: AccountAddress = {
    kind: "shipping",
    title: "ที่อยู่จัดส่งสินค้า",
    lines: mapAddressToLines(order.shipping),
  };
  return {
    id: order.id,
    number: order.number,
    date: formatPostDate(order.date),
    status: order.status_label,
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
  };
}
