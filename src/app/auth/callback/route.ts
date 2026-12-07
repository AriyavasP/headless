import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { finishLogin, safeRedirect } from "@/lib/auth/auth-backend";
import {
  clearOAuthState,
  readOAuthState,
  writeSessionToken,
} from "@/lib/auth/auth-session";

export const dynamic = "force-dynamic";

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

// Behind a proxy request.url can carry the internal address, so prefer the public one.
function baseUrl(request: Request): string {
  const configured = process.env.PUBLIC_URL;
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.origin;
    } catch {
      // fall through to the request URL
    }
  }
  return request.url;
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const base = baseUrl(request);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") || undefined;
  const error = url.searchParams.get("error") || undefined;

  if (!state || (!code && !error)) {
    return noStore(
      NextResponse.redirect(new URL("/login/?error=failed", base)),
    );
  }

  // The state must be the one this browser was given when it started the login.
  const expected = await readOAuthState();
  await clearOAuthState();
  if (!expected || expected !== state) {
    return noStore(
      NextResponse.redirect(new URL("/login/?error=invalid_state", base)),
    );
  }

  const result = await finishLogin(error ? { state, error } : { state, code });

  if (!result.ok) {
    if (result.code === "password_required" && result.pending) {
      const store = await cookies();
      store.set("rea_pending", result.pending, {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: process.env.NODE_ENV === "production",
        path: "/login/link",
        maxAge: 600,
      });

      return noStore(
        NextResponse.redirect(new URL("/login/link/", base)),
      );
    }

    return noStore(
      NextResponse.redirect(
        new URL(`/login/?error=${encodeURIComponent(result.code)}`, base),
      ),
    );
  }

  await writeSessionToken(result.token);

  const target = safeRedirect(result.redirect);
  return noStore(NextResponse.redirect(new URL(target, base)));
}
