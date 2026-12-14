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

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

function readCodes(data: unknown): string[] | null {
  if (!isRecord(data)) {
    return null;
  }

  const codes = data.codes;
  if (!Array.isArray(codes) || !codes.every((code): code is string => typeof code === "string")) {
    return null;
  }

  return codes;
}

async function postCollected(
  path: string,
  token: string,
  body: Record<string, unknown>,
): Promise<string[] | null> {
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

    return readCodes(await readJson(response));
  } catch {
    return null;
  }
}

export async function addCollectedCoupons(token: string, codes: string[]): Promise<string[] | null> {
  return postCollected("/api/collected-coupons/add", token, { codes });
}

export async function fetchCollectedCoupons(token: string): Promise<string[] | null> {
  if (!token) {
    return null;
  }

  try {
    const response = await fetch(backendUrl("/api/collected-coupons"), {
      method: "GET",
      headers: buildHeaders({
        "Session-Token": token,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return null;
    }

    return readCodes(await readJson(response));
  } catch {
    return null;
  }
}
