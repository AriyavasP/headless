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

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function readWishlistIds(data: unknown): number[] | null {
  if (!isRecord(data)) {
    return null;
  }

  const ids = data.ids;
  if (!Array.isArray(ids) || !ids.every((id): id is number => isPositiveInteger(id))) {
    return null;
  }

  return ids;
}

async function postWishlist(
  path: string,
  token: string,
  body: Record<string, unknown>,
): Promise<number[] | null> {
  if (!token) {
    return null;
  }

  try {
    const response = await fetch(backendUrl(path), {
      method: "POST",
      headers: buildHeaders({
        "Content-Type": "application/json",
        "Session-Token": token,
      }),
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return null;
    }

    return readWishlistIds(await readJson(response));
  } catch {
    return null;
  }
}

export async function addWishlist(token: string, ids: number[]): Promise<number[] | null> {
  return postWishlist("/api/wishlist/add", token, { ids });
}

export async function removeWishlist(token: string, id: number): Promise<number[] | null> {
  return postWishlist("/api/wishlist/remove", token, { id });
}
