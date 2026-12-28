export const SIGNUP_COOKIE = "rea_signup";

export const SIGNUP_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/register",
  maxAge: 3600,
};

const SIGNUP_TOKEN_PATTERN = /^[a-f0-9]{40}$/;
const SIGNUP_ID_PATTERN = /^\d+$/;

function parseSignupId(value: string): number | null {
  if (!SIGNUP_ID_PATTERN.test(value)) {
    return null;
  }

  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return null;
  }

  return id;
}

export function encodeSignup(id: string, token: string): string | null {
  if (parseSignupId(id) === null || !SIGNUP_TOKEN_PATTERN.test(token)) {
    return null;
  }

  return `${id}.${token}`;
}

export function decodeSignup(
  value: string | null | undefined,
): { id: number; token: string } | null {
  if (typeof value !== "string") {
    return null;
  }

  const separator = value.indexOf(".");
  if (separator <= 0) {
    return null;
  }

  const rawId = value.slice(0, separator);
  const token = value.slice(separator + 1);
  if (token.includes(".")) {
    return null;
  }

  const id = parseSignupId(rawId);
  if (id === null || !SIGNUP_TOKEN_PATTERN.test(token)) {
    return null;
  }

  return { id, token };
}
