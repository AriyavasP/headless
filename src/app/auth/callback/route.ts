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

function redirectTo(path: string): NextResponse {
  const configured = process.env.PUBLIC_URL;
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return noStore(NextResponse.redirect(new URL(path, parsed.origin)));
      }
    } catch {
      // fall through to a relative redirect
    }
  }

  return noStore(
    new NextResponse(null, { status: 307, headers: { Location: path } }),
  );
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") || undefined;
  const error = url.searchParams.get("error") || undefined;

  if (!state || (!code && !error)) {
    return redirectTo("/login/?error=failed");
  }

  // The state must be the one this browser was given when it started the login.
  const expected = await readOAuthState();
  await clearOAuthState();
  if (!expected || expected !== state) {
    return redirectTo("/login/?error=invalid_state");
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

      return redirectTo("/login/link/");
    }

    return redirectTo(`/login/?error=${encodeURIComponent(result.code)}`);
  }

  await writeSessionToken(result.token);

  const target = safeRedirect(result.redirect);
  return redirectTo(target);
}
