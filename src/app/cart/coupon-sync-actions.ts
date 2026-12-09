"use server";

import { readSessionToken } from "@/lib/auth/auth-session";
import { addCollectedCoupons } from "@/lib/auth/collected-backend";

const CODE_PATTERN = /^[^\p{Cc}]{1,64}$/u;

function normalizeCodes(localCodes: string[]): string[] {
  if (!Array.isArray(localCodes)) {
    return [];
  }

  const seen = new Set<string>();
  const codes: string[] = [];

  for (const code of localCodes) {
    if (typeof code !== "string" || !CODE_PATTERN.test(code) || seen.has(code)) {
      continue;
    }

    seen.add(code);
    codes.push(code);

    if (codes.length >= 100) {
      break;
    }
  }

  return codes;
}

export async function syncCollectedCoupons(
  localCodes: string[],
): Promise<{ status: "anonymous" | "error" | "ok"; codes: string[] }> {
  const codes = normalizeCodes(localCodes);
  const token = await readSessionToken();

  if (!token) {
    return { status: "anonymous", codes: [] };
  }

  const syncedCodes = await addCollectedCoupons(token, codes);
  if (!syncedCodes) {
    return { status: "error", codes: [] };
  }

  return { status: "ok", codes: syncedCodes };
}

export async function pushCollectedCoupon(code: string): Promise<void> {
  if (typeof code !== "string" || !CODE_PATTERN.test(code)) {
    return;
  }

  const token = await readSessionToken();
  if (!token) {
    return;
  }

  await addCollectedCoupons(token, [code]);
}
