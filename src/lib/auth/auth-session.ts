import { cookies } from "next/headers";
import { fetchMe } from "@/lib/auth/auth-backend";

const COOKIE_NAME = "rea_session";
const MAX_AGE = 60 * 60 * 24 * 30;

function cookieOptions() {
  return {
    httpOnly: true,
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
}

export async function clearSessionToken(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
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
