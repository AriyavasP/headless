export type RequestOtpResult =
  | { ok: true; challenge: string; ref: string }
  | { ok: false; code: string };

export type VerifyOtpResult =
  | { ok: true; proof: string }
  | { ok: false; code: string };

export type OtpStatusResult =
  | { ok: true; required: boolean }
  | { ok: false; code: string };

const OTP_TIMEOUT_MS = 20_000;
const MAX_PHONE_PROOF_LENGTH = 1024;

const REQUEST_ERROR_CODES: readonly string[] = ["invalid_phone", "rate_limited", "otp_unavailable"];
const VERIFY_ERROR_CODES: readonly string[] = ["invalid_pin", "otp_expired", "rate_limited", "otp_unavailable"];
const STATUS_ERROR_CODES: readonly string[] = ["invalid_phone"];

function backendBaseUrl(): string {
  return (process.env.BACKEND_URL || "http://localhost:8080").replace(/\/+$/, "");
}

function baseHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const apiKey = process.env.BACKEND_API_KEY;
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  return headers;
}

function requestHeaders(clientIp?: string): Record<string, string> {
  const headers = baseHeaders();
  if (clientIp) headers["X-Client-IP"] = clientIp;
  return headers;
}

async function readErrorCode(res: Response, allowed: readonly string[]): Promise<string> {
  try {
    const raw: unknown = await res.json();
    if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
      const error = (raw as Record<string, unknown>).error;
      if (typeof error === "string" && allowed.includes(error)) {
        return error;
      }
    }
  } catch {
    // Unknown response bodies are treated as an OTP backend failure.
  }
  return "otp_unavailable";
}

export async function requestOtpRequest(phone: string, clientIp?: string): Promise<RequestOtpResult> {
  try {
    const url = new URL(backendBaseUrl() + "/api/checkout/otp/request");
    const res = await fetch(url, {
      method: "POST",
      headers: requestHeaders(clientIp),
      body: JSON.stringify({ phone }),
      cache: "no-store",
      signal: AbortSignal.timeout(OTP_TIMEOUT_MS),
    });

    if (res.status === 200) {
      try {
        const raw: unknown = await res.json();
        if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
          const data = raw as Record<string, unknown>;
          if (typeof data.challenge === "string" && data.challenge.length > 0 && typeof data.ref === "string") {
            return { ok: true, challenge: data.challenge, ref: data.ref };
          }
        }
      } catch {
        // A malformed success body is treated as an OTP backend failure.
      }
      return { ok: false, code: "otp_unavailable" };
    }

    if (res.status >= 400 && res.status < 500) {
      return { ok: false, code: await readErrorCode(res, REQUEST_ERROR_CODES) };
    }

    return { ok: false, code: "otp_unavailable" };
  } catch {
    return { ok: false, code: "otp_unavailable" };
  }
}

export async function verifyOtpRequest(challenge: string, pin: string, clientIp?: string): Promise<VerifyOtpResult> {
  try {
    const url = new URL(backendBaseUrl() + "/api/checkout/otp/verify");
    const res = await fetch(url, {
      method: "POST",
      headers: requestHeaders(clientIp),
      body: JSON.stringify({ challenge, pin }),
      cache: "no-store",
      signal: AbortSignal.timeout(OTP_TIMEOUT_MS),
    });

    if (res.status === 200) {
      try {
        const raw: unknown = await res.json();
        if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
          const data = raw as Record<string, unknown>;
          if (
            typeof data.proof === "string" &&
            data.proof.length > 0 &&
            data.proof.length <= MAX_PHONE_PROOF_LENGTH
          ) {
            return { ok: true, proof: data.proof };
          }
        }
      } catch {
        // A malformed success body is treated as an OTP backend failure.
      }
      return { ok: false, code: "otp_unavailable" };
    }

    if (res.status >= 400 && res.status < 500) {
      return { ok: false, code: await readErrorCode(res, VERIFY_ERROR_CODES) };
    }

    return { ok: false, code: "otp_unavailable" };
  } catch {
    return { ok: false, code: "otp_unavailable" };
  }
}

export async function otpStatusRequest(
  phone: string,
  sessionToken?: string,
  phoneProof?: string,
): Promise<OtpStatusResult> {
  try {
    const url = new URL(backendBaseUrl() + "/api/checkout/otp/status");
    const headers = baseHeaders();
    if (sessionToken) headers["Session-Token"] = sessionToken;
    if (phoneProof) headers["Phone-Proof"] = phoneProof;

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ phone }),
      cache: "no-store",
      signal: AbortSignal.timeout(OTP_TIMEOUT_MS),
    });

    if (res.status === 200) {
      try {
        const raw: unknown = await res.json();
        if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
          const required = (raw as Record<string, unknown>).required;
          if (typeof required === "boolean") {
            return { ok: true, required };
          }
        }
      } catch {
        // A malformed success body is treated as an OTP backend failure.
      }
      return { ok: false, code: "otp_unavailable" };
    }

    if (res.status >= 400 && res.status < 500) {
      return { ok: false, code: await readErrorCode(res, STATUS_ERROR_CODES) };
    }

    return { ok: false, code: "otp_unavailable" };
  } catch {
    return { ok: false, code: "otp_unavailable" };
  }
}
