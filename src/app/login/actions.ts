"use server";

import { redirect } from "next/navigation";
import {
  endSession,
  finishLogin,
  safeRedirect,
  startLogin,
} from "@/lib/auth/auth-backend";
import {
  clearSessionToken,
  readSessionToken,
  writeOAuthState,
  writeSessionToken,
} from "@/lib/auth/auth-session";

const PROVIDER_PATTERN = /^[a-z0-9_-]{1,32}$/;

export async function beginLogin(formData: FormData): Promise<void> {
  const provider = formData.get("provider");

  if (typeof provider !== "string" || !PROVIDER_PATTERN.test(provider)) {
    redirect("/login/?error=unavailable");
  }

  const redirectTo = safeRedirect(formData.get("redirect"));
  const result = await startLogin(provider, redirectTo);

  if (!result.ok) {
    redirect("/login/?error=unavailable");
  }

  // Only the backend's mock provider returns this path. Mock login is disabled
  // in production unless REA_ALLOW_MOCK_LOGIN=1. Finish here instead of bouncing
  // through /auth/callback/, because a server action cannot soft-navigate into a
  // route handler.
  if (result.url.startsWith("/mock-provider")) {
    if (
      !(
        process.env.NODE_ENV !== "production" ||
        process.env.REA_ALLOW_MOCK_LOGIN === "1"
      )
    ) {
      redirect("/login/?error=unavailable");
    }

    const done = await finishLogin({
      state: result.state,
      code: "ok:mock-user:shopper@example.com:true",
    });
    if (!done.ok) {
      redirect(`/login/?error=${encodeURIComponent(done.code)}`);
    }
    await writeSessionToken(done.token);
    redirect(safeRedirect(done.redirect));
  }

  await writeOAuthState(result.state);
  redirect(result.url);
}

export async function logout(): Promise<void> {
  const token = await readSessionToken();

  if (token) {
    await endSession(token);
  }

  await clearSessionToken();
  redirect("/");
}
