"use server";

import { readSessionToken } from "@/lib/auth/auth-session";
import { addWishlist, removeWishlist, type WishlistResponse } from "@/lib/auth/wishlist-backend";

function normalizeIds(localIds: number[]): number[] {
  if (!Array.isArray(localIds)) {
    return [];
  }

  const seen = new Set<number>();
  const ids: number[] = [];

  for (const id of localIds) {
    if (!Number.isInteger(id) || id <= 0 || seen.has(id)) {
      continue;
    }

    seen.add(id);
    ids.push(id);

    if (ids.length >= 200) {
      break;
    }
  }

  return ids;
}

export async function syncWishlist(
  localIds: number[],
): Promise<{ status: "anonymous" | "error" | "ok"; ids: number[]; items?: WishlistResponse["items"] }> {
  const ids = normalizeIds(localIds);
  const token = await readSessionToken();

  if (!token) {
    return { status: "anonymous", ids: [] };
  }

  const result = await addWishlist(token, ids);
  if (!result) {
    // The backend failed or is off: keep whatever the browser has instead of wiping it.
    return { status: "error", ids: [] };
  }

  return { status: "ok", ids: result.ids, items: result.items };
}

export async function pushWishlistChange(id: number, saved: boolean): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) {
    return;
  }

  const token = await readSessionToken();
  if (!token) {
    return;
  }

  if (saved) {
    await addWishlist(token, [id]);
  } else {
    await removeWishlist(token, id);
  }
}
