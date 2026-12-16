import { cookies } from "next/headers";
import { fetchMe } from "@/lib/auth/auth-backend";

const COOKIE_NAME = "rea_session";
const MAX_AGE = 60 * 60 * 24 * 30;

const PENDING_COOKIE_NAME = "rea_pending";
const PENDING_MAX_AGE = 60 * 10;

const SIGNED_IN_HINT_COOKIE = "rea_signed_in";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  };
}

function pendingCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/login/link",
    maxAge: PENDING_MAX_AGE,
  };
}

function hintCookieOptions() {
  return {
    httpOnly: false,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  };
}

export async function readSessionToken(): Promise<string | undefined> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  return token && token.length > 0 ? token : undefined;
}

export async function writeSessionToken(token: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, token, cookieOptions());
  store.set(SIGNED_IN_HINT_COOKIE, "1", hintCookieOptions());
}

export async function clearSessionToken(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
  store.set(SIGNED_IN_HINT_COOKIE, "", { ...hintCookieOptions(), maxAge: 0 });
}

export async function readPendingToken(): Promise<string | undefined> {
  const store = await cookies();
  const token = store.get(PENDING_COOKIE_NAME)?.value;
  return token && token.length > 0 ? token : undefined;
}

export async function clearPendingToken(): Promise<void> {
  const store = await cookies();
  store.set(PENDING_COOKIE_NAME, "", { ...pendingCookieOptions(), maxAge: 0 });
}

export async function getCurrentUser(): Promise<
  | { status: "signed-in"; user: { id: number; displayName: string } }
  | { status: "anonymous" }
> {
  const token = await readSessionToken();
  if (!token) {
    return { status: "anonymous" };
  }

  const user = await fetchMe(token);
  if (!user) {
    return { status: "anonymous" };
  }

  return { status: "signed-in", user };
}

// Binds the OAuth round trip to the browser that started it, so a callback link made by
// someone else (login CSRF) is refused.
const OAUTH_STATE_COOKIE = "rea_oauth_state";

function oauthStateOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/auth/callback",
    maxAge,
  };
}

export async function writeOAuthState(state: string): Promise<void> {
  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, state, oauthStateOptions(600));
}

export async function readOAuthState(): Promise<string | undefined> {
  const store = await cookies();
  const value = store.get(OAUTH_STATE_COOKIE)?.value;
  return value && value.length > 0 ? value : undefined;
}

export async function clearOAuthState(): Promise<void> {
  const store = await cookies();
  store.set(OAUTH_STATE_COOKIE, "", oauthStateOptions(0));
}
