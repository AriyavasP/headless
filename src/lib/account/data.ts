// Placeholder data. Replace each function with a backend call once the
// plugin exposes orders, addresses, coupons and profile endpoints.

export type AccountOrder = { number: string; date: string; status: string; items: number; total: number };
export type AccountCoupon = { id: string; value: string; minSpend: string; title: string; expiry: string };
export type AccountAddress = { kind: "billing" | "shipping"; title: string; lines: string[] };
export type AccountProfile = { firstName: string; lastName: string; displayName: string; email: string; birthMonth: string | null };

export async function getOrders(): Promise<AccountOrder[]> {
  return [{ number: "#210545", date: "11/12/2026", status: "รอแจ้งชำระเงิน", items: 5, total: 3391 }];
}

export async function getCoupons(): Promise<AccountCoupon[]> {
  return [
    { id: "privilege", value: "฿150", minSpend: "ขั้นต่ำ ฿2,500", title: "คูปอง Privilege Card", expiry: "ใช้ได้ถึง 31 มี.ค. 70" },
    { id: "returning", value: "฿300", minSpend: "ขั้นต่ำ ฿2,500", title: "คูปองลูกค้าเก่า", expiry: "ใช้ได้ถึง 31 ธ.ค. 69" },
  ];
}

export async function getAddresses(): Promise<AccountAddress[]> {
  const lines = ["Ariyavas Praipong", "426/9", "บึงพระ", "พิษณุโลก", "กรุงเทพมหานคร", "65000"];
  return [
    { kind: "billing", title: "ที่อยู่ในใบเสร็จ", lines },
    { kind: "shipping", title: "ที่อยู่จัดส่งสินค้า", lines: ["Ariyavas Praipong", "426/9", "บึงพระ", "เมืองพิษณุโลก", "พิษณุโลก", "65000"] },
  ];
}

export async function getProfile(displayName: string): Promise<AccountProfile> {
  return { firstName: "", lastName: "", displayName, email: "", birthMonth: null };
}

export type AddressDetail = { firstName: string; lastName: string; address1: string; address2: string; district: string; province: string; postcode: string; phone: string; email: string };

// Placeholder until the backend has an address endpoint.
export async function getAddressDetail(kind: "billing" | "shipping"): Promise<AddressDetail> {
  void kind;
  return {
    firstName: "Ariyavas",
    lastName: "Praipong",
    address1: "426/9",
    address2: "บึงพระ",
    district: "พิษณุโลก",
    province: "กรุงเทพมหานคร",
    postcode: "65000",
    phone: "+66992439788",
    email: "ariyavasp@mindedge.co.th",
  };
}
