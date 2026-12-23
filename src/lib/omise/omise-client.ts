export type CardInput = {
  name: string;
  number: string;
  expiry: string;
  cvc: string;
};

export type CardField = keyof CardInput;
export type CardErrors = Partial<Record<CardField, string>>;

type OmiseTokenResponse = {
  id?: string;
};

type OmiseCardAttributes = {
  name: string;
  number: string;
  expiration_month: number;
  expiration_year: number;
  security_code: string;
};

export type OmiseGlobal = {
  setPublicKey(publicKey: string): void;
  createToken(
    type: "card",
    attributes: OmiseCardAttributes,
    callback: (statusCode: number, response: OmiseTokenResponse) => void,
  ): void;
};

declare global {
  interface Window {
    Omise?: OmiseGlobal;
  }
}

const OMISE_SCRIPT_SRC = "https://cdn.omise.co/omise.js";
const OMISE_LOAD_TIMEOUT_MS = 10000;

let omiseLoader: Promise<OmiseGlobal> | null = null;

export function normalizeCardNumber(s: string): string {
  return s.replace(/\D/g, "");
}

export function luhnValid(number: string): boolean {
  const compact = number.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(compact)) return false;

  let sum = 0;
  let doubleDigit = false;

  for (let index = compact.length - 1; index >= 0; index -= 1) {
    let digit = Number(compact[index]);

    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }

    sum += digit;
    doubleDigit = !doubleDigit;
  }

  return sum % 10 === 0;
}

export function parseExpiry(expiry: string): { month: number; year: number } | null {
  const value = expiry.trim();
  const slashMatch = /^(\d{2})\s*\/\s*(\d{2}|\d{4})$/.exec(value);
  const compactMatch = /^(\d{2})(\d{2}|\d{4})$/.exec(value);
  const match = slashMatch ?? compactMatch;

  if (!match) return null;

  const month = Number(match[1]);
  const yearText = match[2];

  if (month < 1 || month > 12) return null;

  const year = yearText.length === 2 ? 2000 + Number(yearText) : Number(yearText);

  return { month, year };
}

export function isExpired(month: number, year: number, now = new Date()): boolean {
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year)) {
    return true;
  }

  const fullYear = year >= 0 && year < 100 ? 2000 + year : year;
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (fullYear < currentYear) return true;
  if (fullYear === currentYear && month < currentMonth) return true;

  return false;
}

export function validateCard(card: CardInput): CardErrors {
  const errors: CardErrors = {};

  const name = card.name.trim();
  if (!name) {
    errors.name = "กรุณากรอกชื่อบนบัตร";
  } else if (name.length > 100) {
    errors.name = "ชื่อบนบัตรต้องไม่เกิน 100 ตัวอักษร";
  }

  const number = normalizeCardNumber(card.number);
  if (!number) {
    errors.number = "กรุณากรอกหมายเลขบัตร";
  } else if (number.length < 13 || number.length > 19 || !luhnValid(number)) {
    errors.number = "หมายเลขบัตรไม่ถูกต้อง";
  }

  const expiry = card.expiry.trim();
  if (!expiry) {
    errors.expiry = "กรุณากรอกวันหมดอายุ";
  } else {
    const parsed = parseExpiry(expiry);
    if (!parsed) {
      errors.expiry = "วันหมดอายุไม่ถูกต้อง";
    } else if (isExpired(parsed.month, parsed.year)) {
      errors.expiry = "บัตรหมดอายุแล้ว";
    }
  }

  const cvc = card.cvc.trim();
  if (!cvc) {
    errors.cvc = "กรุณากรอกรหัสความปลอดภัย";
  } else if (!/^\d{3,4}$/.test(cvc)) {
    errors.cvc = "รหัสความปลอดภัยต้องเป็นตัวเลข 3 หรือ 4 หลัก";
  }

  return errors;
}

export function loadOmiseJs(): Promise<OmiseGlobal> {
  if (typeof window !== "undefined" && window.Omise) {
    return Promise.resolve(window.Omise);
  }

  if (typeof window === "undefined" || typeof document === "undefined") {
    return Promise.reject(new Error("Omise.js can only be loaded in a browser"));
  }

  if (omiseLoader) return omiseLoader;

  omiseLoader = new Promise<OmiseGlobal>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${OMISE_SCRIPT_SRC}"]`,
    );
    const script = existingScript ?? document.createElement("script");
    let timeoutId: number | undefined;

    function cleanup() {
      script.removeEventListener("load", handleLoad);
      script.removeEventListener("error", handleError);

      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    }

    function fail(error: Error) {
      cleanup();
      omiseLoader = null;
      script.remove();
      reject(error);
    }

    function handleLoad() {
      const omise = window.Omise;

      if (omise) {
        cleanup();
        resolve(omise);
      } else {
        fail(new Error("Omise.js loaded without the Omise global"));
      }
    }

    function handleError() {
      fail(new Error("Unable to load Omise.js"));
    }

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);

    timeoutId = window.setTimeout(() => {
      fail(new Error("Omise.js load timed out"));
    }, OMISE_LOAD_TIMEOUT_MS);

    if (!existingScript) {
      script.src = OMISE_SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return omiseLoader;
}

export async function createCardToken(
  publicKey: string,
  card: CardInput,
): Promise<
  | { ok: true; token: string }
  | { ok: false; code: "card_declined" | "network" | "invalid_key" }
> {
  const expiry = parseExpiry(card.expiry);
  if (!expiry) return { ok: false, code: "card_declined" };

  let omise: OmiseGlobal;

  try {
    omise = await loadOmiseJs();
  } catch {
    return { ok: false, code: "network" };
  }

  try {
    omise.setPublicKey(publicKey);
  } catch {
    return { ok: false, code: "invalid_key" };
  }

  return new Promise((resolve) => {
    try {
      omise.createToken(
        "card",
        {
          name: card.name,
          number: normalizeCardNumber(card.number),
          expiration_month: expiry.month,
          expiration_year: expiry.year,
          security_code: card.cvc.trim(),
        },
        (statusCode, response) => {
          if (
            statusCode === 200 &&
            typeof response?.id === "string" &&
            response.id.startsWith("tokn_")
          ) {
            resolve({ ok: true, token: response.id });
            return;
          }

          if (statusCode === 401 || statusCode === 403) {
            resolve({ ok: false, code: "invalid_key" });
            return;
          }

          resolve({ ok: false, code: "card_declined" });
        },
      );
    } catch {
      resolve({ ok: false, code: "network" });
    }
  });
}
