type ConfirmPaymentResult =
  | {
      ok: true;
      status: "paid" | "failed" | "pending";
      orderNumber: string;
      qrUrl: string;
      totalMinor: number;
      expiresAt: string;
    }
  | { ok: false; code: "not_found" | "unavailable" };

function backendBaseUrl(): string {
  return (process.env.BACKEND_URL || "http://localhost:8080").replace(/\/+$/, "");
}

function readQrUrl(value: unknown): string {
  return typeof value === "string" && value.startsWith("https://") ? value : "";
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

        if (status === "paid" || status === "failed" || status === "pending") {
          return {
            ok: true,
            status,
            orderNumber: typeof data.order_number === "string" ? data.order_number : "",
            qrUrl: readQrUrl(data.qr_url),
            totalMinor:
              typeof totalMinor === "number" &&
              Number.isSafeInteger(totalMinor) &&
              totalMinor >= 0
                ? totalMinor
                : 0,
            expiresAt: typeof data.expires_at === "string" ? data.expires_at : "",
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
