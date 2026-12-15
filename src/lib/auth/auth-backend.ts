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

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

async function readErrorMessage(response: Response): Promise<string | undefined> {
  const data = await readJson(response);
  if (isRecord(data) && typeof data.error === "string") {
    return data.error;
  }
  return undefined;
}

function isUnsafeRedirectPart(value: string): boolean {
  return (
    value.includes("\\") ||
    /[\u0000-\u001F\u007F-\u009F]/.test(value) ||
    /[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)
  );
}

export function safeRedirect(p: unknown): string {
  if (typeof p !== "string") {
    return "/";
  }

  if (!p.startsWith("/") || p.startsWith("//") || p.startsWith("/\\")) {
    return "/";
  }

  if (isUnsafeRedirectPart(p)) {
    return "/";
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(p);
  } catch {
    return "/";
  }

  if (decoded !== p) {
    if (
      !decoded.startsWith("/") ||
      decoded.startsWith("//") ||
      decoded.startsWith("/\\") ||
      isUnsafeRedirectPart(decoded)
    ) {
      return "/";
    }
  }

  return p;
}

export async function getProviders(): Promise<string[]> {
  try {
    const response = await fetch(backendUrl("/api/auth/providers"), {
      method: "GET",
      headers: buildHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return [];
    }

    const data = await readJson(response);
    if (!isRecord(data) || !Array.isArray(data.providers)) {
      return [];
    }

    const providers = data.providers;
    if (!providers.every((provider): provider is string => isNonEmptyString(provider))) {
      return [];
    }

    return providers;
  } catch {
    return [];
  }
}

export async function startLogin(
  provider: string,
  redirect: string,
): Promise<
  | { ok: true; url: string; state: string }
  | { ok: false; code: "unknown_provider" | "unavailable" }
> {
  try {
    const response = await fetch(backendUrl("/api/auth/oauth/start"), {
      method: "POST",
      headers: buildHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ provider, redirect }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (response.status === 404) {
      return { ok: false, code: "unknown_provider" };
    }

    if (!response.ok) {
      return { ok: false, code: "unavailable" };
    }

    const data = await readJson(response);
    if (!isRecord(data) || !isNonEmptyString(data.url) || !isNonEmptyString(data.state)) {
      return { ok: false, code: "unavailable" };
    }

    return { ok: true, url: data.url, state: data.state };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function finishLogin(input: {
  state: string;
  code?: string;
  error?: string;
}): Promise<
  | { ok: true; token: string; redirect: string }
  | {
      ok: false;
      code:
        | "cancelled"
        | "invalid_state"
        | "password_required"
        | "email_required"
        | "failed"
        | "unavailable";
      pending?: string;
    }
> {
  try {
    const body: { state: string; code?: string; error?: string } = {
      state: input.state,
    };

    if (typeof input.error === "string" && input.error.length > 0) {
      body.error = input.error;
    } else if (typeof input.code === "string" && input.code.length > 0) {
      body.code = input.code;
    }

    const response = await fetch(backendUrl("/api/auth/oauth/callback"), {
      method: "POST",
      headers: buildHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (response.ok) {
      const data = await readJson(response);
      if (
        !isRecord(data) ||
        !isNonEmptyString(data.token) ||
        typeof data.redirect !== "string"
      ) {
        return { ok: false, code: "failed" };
      }

      return { ok: true, token: data.token, redirect: data.redirect };
    }

    if (response.status === 409) {
      const data = await readJson(response);
      if (
        isRecord(data) &&
        typeof data.pending === "string" &&
        data.pending.length >= 1 &&
        data.pending.length <= 128
      ) {
        return { ok: false, code: "password_required", pending: data.pending };
      }
      return { ok: false, code: "password_required" };
    }

    if (response.status === 422) {
      return { ok: false, code: "email_required" };
    }

    if (response.status === 502) {
      return { ok: false, code: "unavailable" };
    }

    if (response.status === 400) {
      const message = (await readErrorMessage(response))?.toLowerCase() ?? "";
      if (message.includes("cancel")) {
        return { ok: false, code: "cancelled" };
      }
      if (message.includes("invalid state") || message.includes("invalid_state")) {
        return { ok: false, code: "invalid_state" };
      }
      return { ok: false, code: "failed" };
    }

    return { ok: false, code: "failed" };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function linkAccount(
  pending: string,
  password: string,
  clientIp?: string,
): Promise<
  | { ok: true; token: string; redirect: string }
  | { ok: false; code: "bad_password" | "invalid_request" | "too_many_attempts" | "unavailable" }
> {
  try {
    const response = await fetch(backendUrl("/api/auth/oauth/link"), {
      method: "POST",
      headers: buildHeaders(
        clientIp
          ? { "Content-Type": "application/json", "X-Client-IP": clientIp }
          : { "Content-Type": "application/json" },
      ),
      body: JSON.stringify({ pending, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (response.ok) {
      const data = await readJson(response);
      if (
        !isRecord(data) ||
        !isNonEmptyString(data.token) ||
        typeof data.redirect !== "string"
      ) {
        return { ok: false, code: "unavailable" };
      }

      return { ok: true, token: data.token, redirect: data.redirect };
    }

    if (response.status === 429) {
      return { ok: false, code: "too_many_attempts" };
    }

    if (response.status === 401) {
      return { ok: false, code: "bad_password" };
    }

    if (response.status === 400) {
      return { ok: false, code: "invalid_request" };
    }

    return { ok: false, code: "unavailable" };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

type PasswordAuthResult =
  | { ok: true; token: string; redirect: string }
  | {
      ok: false;
      code:
        | "invalid_credentials"
        | "invalid_request"
        | "too_many_attempts"
        | "unavailable";
    };

type CompleteSignupResult =
  | { ok: true; token: string; redirect: string }
  | {
      ok: false;
      code: "invalid_token" | "invalid_request" | "too_many_attempts" | "unavailable";
    };

function passwordHeaders(clientIp?: string): Record<string, string> {
  const extra: Record<string, string> = { "Content-Type": "application/json" };
  if (typeof clientIp === "string" && clientIp.length > 0) {
    extra["X-Client-IP"] = clientIp;
  }
  return buildHeaders(extra);
}

async function readPasswordAuthResponse(
  response: Response,
): Promise<PasswordAuthResult> {
  if (response.ok) {
    const data = await readJson(response);
    if (
      !isRecord(data) ||
      !isNonEmptyString(data.token) ||
      typeof data.redirect !== "string"
    ) {
      return { ok: false, code: "unavailable" };
    }

    return { ok: true, token: data.token, redirect: data.redirect };
  }

  if (response.status === 401) {
    return { ok: false, code: "invalid_credentials" };
  }

  if (response.status === 400) {
    return { ok: false, code: "invalid_request" };
  }

  if (response.status === 429) {
    return { ok: false, code: "too_many_attempts" };
  }

  if (response.status === 502) {
    return { ok: false, code: "unavailable" };
  }

  return { ok: false, code: "unavailable" };
}

export async function passwordLogin(input: {
  email: string;
  password: string;
  clientIp?: string;
}): Promise<PasswordAuthResult> {
  try {
    const response = await fetch(backendUrl("/api/auth/login"), {
      method: "POST",
      headers: passwordHeaders(input.clientIp),
      body: JSON.stringify({ email: input.email, password: input.password }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    return await readPasswordAuthResponse(response);
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function requestSignup(input: {
  email: string;
  clientIp?: string;
}): Promise<
  | { ok: true }
  | {
      ok: false;
      code: "invalid_request" | "too_many_attempts" | "unavailable";
    }
> {
  try {
    const response = await fetch(backendUrl("/api/auth/register"), {
      method: "POST",
      headers: passwordHeaders(input.clientIp),
      body: JSON.stringify({ email: input.email }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (response.ok) {
      const data = await readJson(response);
      if (!isRecord(data) || data.status !== "sent") {
        return { ok: false, code: "unavailable" };
      }

      return { ok: true };
    }

    if (response.status === 400) {
      return { ok: false, code: "invalid_request" };
    }

    if (response.status === 429) {
      return { ok: false, code: "too_many_attempts" };
    }

    if (response.status === 502) {
      return { ok: false, code: "unavailable" };
    }

    return { ok: false, code: "unavailable" };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function completeSignup(input: {
  id: number;
  token: string;
  password: string;
  clientIp?: string;
}): Promise<CompleteSignupResult> {
  try {
    const response = await fetch(backendUrl("/api/auth/register/complete"), {
      method: "POST",
      headers: passwordHeaders(input.clientIp),
      body: JSON.stringify({
        id: input.id,
        token: input.token,
        password: input.password,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (response.ok) {
      const data = await readJson(response);
      if (
        !isRecord(data) ||
        !isNonEmptyString(data.token) ||
        typeof data.redirect !== "string"
      ) {
        return { ok: false, code: "unavailable" };
      }

      return { ok: true, token: data.token, redirect: data.redirect };
    }

    if (response.status === 400) {
      const message = (await readErrorMessage(response))?.toLowerCase() ?? "";
      if (message.includes("invalid token") || message.includes("invalid_token")) {
        return { ok: false, code: "invalid_token" };
      }
      return { ok: false, code: "invalid_request" };
    }

    if (response.status === 429) {
      return { ok: false, code: "too_many_attempts" };
    }

    if (response.status === 502) {
      return { ok: false, code: "unavailable" };
    }

    return { ok: false, code: "unavailable" };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function fetchMe(
  token: string,
): Promise<{ id: number; displayName: string } | null> {
  if (!token) {
    return null;
  }

  const startedAt = performance.now();
  let status: number | "error" = "error";

  try {
    const response = await fetch(backendUrl("/api/auth/me"), {
      method: "GET",
      headers: buildHeaders({ "Session-Token": token }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    status = response.status;

    if (!response.ok) {
      return null;
    }

    const data = await readJson(response);
    if (
      !isRecord(data) ||
      typeof data.id !== "number" ||
      !Number.isFinite(data.id) ||
      typeof data.display_name !== "string"
    ) {
      return null;
    }

    return { id: data.id, displayName: data.display_name };
  } catch {
    return null;
  } finally {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[rea-timing] GET /api/auth/me ${status} ${Math.round(performance.now() - startedAt)}ms`);
    }
  }
}

export async function endSession(token: string): Promise<void> {
  if (!token) {
    return;
  }

  try {
    await fetch(backendUrl("/api/auth/logout"), {
      method: "POST",
      headers: buildHeaders({ "Session-Token": token }),
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    return;
  }
}
