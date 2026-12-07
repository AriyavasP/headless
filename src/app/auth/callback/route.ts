import { NextResponse } from "next/server";
import { finishLogin, safeRedirect } from "@/lib/auth/auth-backend";
import { writeSessionToken } from "@/lib/auth/auth-session";

export const dynamic = "force-dynamic";

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") || undefined;
  const error = url.searchParams.get("error") || undefined;

  if (!state || (!code && !error)) {
    return noStore(
      NextResponse.redirect(new URL("/login/?error=failed", request.url)),
    );
  }

  const result = await finishLogin(error ? { state, error } : { state, code });

  if (!result.ok) {
    return noStore(
      NextResponse.redirect(
        new URL(`/login/?error=${encodeURIComponent(result.code)}`, request.url),
      ),
    );
  }

  await writeSessionToken(result.token);

  const target = safeRedirect(result.redirect);
  return noStore(NextResponse.redirect(new URL(target, request.url)));
}
