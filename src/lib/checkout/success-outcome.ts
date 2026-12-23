import { ORDER_KEY_PATTERN } from "./order-key";

const PM_VALUES = ["omise", "omise_promptpay", "omise_truemoney", "omise_rabbit_linepay"];

export type SuccessParams = {
  order: number;
  key: string;
  pm: string;
};

function readPm(pm?: string | string[]): string {
  return typeof pm === "string" && PM_VALUES.includes(pm) ? pm : "omise";
}

export function readSuccessParams(params: {
  order?: string | string[];
  key?: string | string[];
  pm?: string | string[];
}): SuccessParams | null {
  const orderParam = typeof params.order === "string" ? params.order : "";
  const key = typeof params.key === "string" ? params.key : "";

  if (!/^\d{1,12}$/.test(orderParam) || !ORDER_KEY_PATTERN.test(key)) {
    return null;
  }

  const order = Number(orderParam);
  if (!Number.isSafeInteger(order) || order <= 0) {
    return null;
  }

  return { order, key, pm: readPm(params.pm) };
}

export function buildSuccessPath(order: number, key: string): string {
  return `/checkout/success/?order=${order}&key=${encodeURIComponent(key)}&pm=omise`;
}

export type ConfirmLike =
  | { ok: true; status: "paid" | "failed" | "pending"; paymentMethod: string }
  | { ok: false; code: string };

export type SuccessOutcome =
  | { kind: "redirect"; to: string }
  | { kind: "show"; method: "cod" | "bacs" | "other"; paid: boolean };

export async function decideSuccessOutcome(
  params: Parameters<typeof readSuccessParams>[0],
  confirm: (order: number, key: string) => Promise<ConfirmLike>
): Promise<SuccessOutcome> {
  const parsed = readSuccessParams(params);

  if (!parsed) {
    return { kind: "redirect", to: "/" };
  }

  const result = await confirm(parsed.order, parsed.key);

  if (!result.ok) {
    return { kind: "redirect", to: "/" };
  }

  if (result.status === "failed") {
    return { kind: "redirect", to: "/checkout/?payment=failed" };
  }

  const method =
    result.paymentMethod === "cod"
      ? "cod"
      : result.paymentMethod === "bacs"
        ? "bacs"
        : "other";

  if (result.status === "paid") {
    return { kind: "show", method, paid: true };
  }

  if (method === "cod" || method === "bacs") {
    return { kind: "show", method, paid: false };
  }

  return {
    kind: "redirect",
    to: `/checkout/return/?order=${parsed.order}&key=${encodeURIComponent(parsed.key)}&pm=${parsed.pm}`,
  };
}
