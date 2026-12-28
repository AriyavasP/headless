const MAX_BODY_BYTES = 8192;
const MAX_FIELD_LENGTH = 200;
const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 60_000;

let rateWindowStart: number | null = null;
let rateLimitCount = 0;

function noContent(): Response {
  return new Response(null, { status: 204 });
}

function canLog(): boolean {
  const now = Date.now();
  if (rateWindowStart === null || now - rateWindowStart >= RATE_LIMIT_WINDOW_MS) {
    rateWindowStart = now;
    rateLimitCount = 0;
  }
  if (rateLimitCount >= RATE_LIMIT_MAX) return false;
  rateLimitCount += 1;
  return true;
}

async function readBodyWithLimit(request: Request, limit: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array(0);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      total += value.byteLength;
      if (total > limit) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getStringField(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value : "";
}

function reduceBlockedUri(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const lower = trimmed.toLowerCase();
  if (
    lower === "inline" ||
    lower === "eval" ||
    lower === "data" ||
    lower === "blob" ||
    lower === "self" ||
    lower === "none"
  ) {
    return lower;
  }
  if (lower.startsWith("data:")) return "data";
  if (lower.startsWith("blob:")) return "blob";
  if (trimmed.startsWith("//")) {
    try {
      return new URL(`https:${trimmed}`).origin;
    } catch {
      return trimmed;
    }
  }

  try {
    const url = new URL(trimmed);
    if (url.origin && url.origin !== "null") return url.origin;
    return url.protocol.replace(/:$/, "");
  } catch {
    return trimmed;
  }
}

function getDocumentPathname(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";

  try {
    return new URL(trimmed).pathname;
  } catch {
    const noHash = trimmed.split("#")[0] ?? "";
    return noHash.split("?")[0] ?? "";
  }
}

function sanitizeField(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g, "").slice(0, MAX_FIELD_LENGTH);
}

async function processReport(request: Request): Promise<void> {
  const contentLengthHeader = request.headers.get("content-length");
  if (!contentLengthHeader) return;

  const trimmedContentLength = contentLengthHeader.trim();
  if (!/^\d+$/.test(trimmedContentLength)) return;

  const contentLength = Number(trimmedContentLength);
  if (!Number.isSafeInteger(contentLength) || contentLength > MAX_BODY_BYTES) return;

  const bodyBytes = await readBodyWithLimit(request, MAX_BODY_BYTES);
  if (!bodyBytes) return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bodyBytes));
  } catch {
    return;
  }

  if (!isRecord(parsed) || !isRecord(parsed["csp-report"])) return;
  const report = parsed["csp-report"];

  const directive = sanitizeField(getStringField(report, "violated-directive"));
  const blockedUri = sanitizeField(reduceBlockedUri(getStringField(report, "blocked-uri")));
  const documentPathname = sanitizeField(getDocumentPathname(getStringField(report, "document-uri")));

  if (!canLog()) return;
  console.warn(`CSP report: directive=${directive} blocked=${blockedUri} document=${documentPathname}`);
}

export async function POST(request: Request): Promise<Response> {
  try {
    await processReport(request);
  } catch {
    // Always answer 204, including for malformed report bodies.
  }
  return noContent();
}
