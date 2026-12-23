export type PaymentOrderAddressFields = {
  address1: string;
  subdistrict: string;
  district: string;
  province: string;
  postcode: string;
};

export type PaymentOrderAddress = {
  name: string;
  lines: string[];
  phone: string;
  email: string;
  fields: PaymentOrderAddressFields | null;
};

export type PaymentOrderItem = {
  name: string;
  quantity: number;
  totalMinor: number;
  image: string;
};

export type PaymentOrderDetail = {
  date: string;
  items: PaymentOrderItem[];
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  shippingTitle: string;
  billing: PaymentOrderAddress;
  shipping: PaymentOrderAddress;
};

type ConfirmPaymentResult =
  | {
      ok: true;
      status: "paid" | "failed" | "pending";
      paymentMethod: string;
      orderNumber: string;
      qrUrl: string;
      authorizeUrl?: string;
      // null when the backend sent no usable total: show nothing rather than a made up zero
      totalMinor: number | null;
      expiresAt: string;
      order: PaymentOrderDetail | null;
    }
  | { ok: false; code: "not_found" | "unavailable" };

function backendBaseUrl(): string {
  return (process.env.BACKEND_URL || "http://localhost:8080").replace(/\/+$/, "");
}

function readQrUrl(value: unknown): string {
  return typeof value === "string" && value.startsWith("https://") ? value : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNonNegativeInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : null;
}

function readPaymentOrderDate(value: unknown): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }

  return Number.isFinite(Date.parse(value)) ? value : null;
}

function readPaymentOrderAddress(value: unknown): PaymentOrderAddress | null {
  if (!isRecord(value)) {
    return null;
  }

  const name = value.name;
  const rawLines = value.lines;
  const phone = value.phone;
  const email = value.email;

  if (
    typeof name !== "string" ||
    !Array.isArray(rawLines) ||
    typeof phone !== "string" ||
    typeof email !== "string"
  ) {
    return null;
  }

  const lines: string[] = [];
  for (const line of rawLines) {
    if (typeof line !== "string") {
      return null;
    }
    lines.push(line);
  }

  let fields: PaymentOrderAddressFields | null = null;
  if (isRecord(value.fields)) {
    const address1 = value.fields.address_1;
    const subdistrict = value.fields.address_2;
    const district = value.fields.city;
    const province = value.fields.state;
    const postcode = value.fields.postcode;

    if (
      typeof address1 === "string" &&
      typeof subdistrict === "string" &&
      typeof district === "string" &&
      typeof province === "string" &&
      typeof postcode === "string"
    ) {
      fields = { address1, subdistrict, district, province, postcode };
    }
  }

  return { name, lines, phone, email, fields };
}

function readPaymentOrderItems(value: unknown): PaymentOrderItem[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items: PaymentOrderItem[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      return null;
    }

    const name = entry.name;
    const quantity = readNonNegativeInteger(entry.quantity);
    const totalMinor = readNonNegativeInteger(entry.total_minor);
    const image = entry.image;

    if (
      typeof name !== "string" ||
      quantity === null ||
      quantity <= 0 ||
      totalMinor === null ||
      typeof image !== "string"
    ) {
      return null;
    }

    items.push({ name, quantity, totalMinor, image });
  }

  return items;
}

function readPaymentOrder(value: unknown): PaymentOrderDetail | null {
  if (!isRecord(value)) {
    return null;
  }

  const date = readPaymentOrderDate(value.date);
  const items = readPaymentOrderItems(value.items);
  const subtotalMinor = readNonNegativeInteger(value.subtotal_minor);
  const discountMinor = readNonNegativeInteger(value.discount_minor);
  const shippingMinor = readNonNegativeInteger(value.shipping_minor);
  const shippingTitle = value.shipping_title;
  const billing = readPaymentOrderAddress(value.billing);
  const shipping = readPaymentOrderAddress(value.shipping);

  if (
    date === null ||
    items === null ||
    subtotalMinor === null ||
    discountMinor === null ||
    shippingMinor === null ||
    typeof shippingTitle !== "string" ||
    billing === null ||
    shipping === null
  ) {
    return null;
  }

  return {
    date,
    items,
    subtotalMinor,
    discountMinor,
    shippingMinor,
    shippingTitle,
    billing,
    shipping,
  };
}

export async function confirmPaymentRequest(order: number, key: string): Promise<ConfirmPaymentResult> {
  try {
    const url = new URL(backendBaseUrl() + "/api/omise/confirm");
    const apiKey = process.env.BACKEND_API_KEY;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ order, key }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });

    if (res.status === 404) {
      return { ok: false, code: "not_found" };
    }

    if (res.status !== 200) {
      return { ok: false, code: "unavailable" };
    }

    try {
      const raw: unknown = await res.json();
      if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
        const data = raw as Record<string, unknown>;
        const status = data.status;
        const totalMinor = data.total_minor;
        const authorizeUrl = readQrUrl(data.authorize_url);

        if (status === "paid" || status === "failed" || status === "pending") {
          return {
            ok: true,
            status,
            paymentMethod:
              typeof data.payment_method === "string" ? data.payment_method : "",
            orderNumber: typeof data.order_number === "string" ? data.order_number : "",
            qrUrl: readQrUrl(data.qr_url),
            ...(authorizeUrl !== "" ? { authorizeUrl } : {}),
            totalMinor:
              typeof totalMinor === "number" &&
              Number.isSafeInteger(totalMinor) &&
              totalMinor >= 0
                ? totalMinor
                : null,
            expiresAt: typeof data.expires_at === "string" ? data.expires_at : "",
            order: readPaymentOrder(data.order),
          };
        }
      }
    } catch {
      return { ok: false, code: "unavailable" };
    }

    return { ok: false, code: "unavailable" };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function paymentSocketTicketRequest(order: number, key: string): Promise<string | null> {
  try {
    const url = new URL(backendBaseUrl() + "/api/omise/ws-ticket");
    const apiKey = process.env.BACKEND_API_KEY;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ order, key }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });

    if (res.status !== 200) {
      return null;
    }

    try {
      const raw: unknown = await res.json();
      if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
        const data = raw as Record<string, unknown>;
        const ticket = data.ticket;
        if (typeof ticket === "string" && ticket.length > 0) {
          return ticket;
        }
      }
    } catch {
      return null;
    }

    return null;
  } catch {
    return null;
  }
}
