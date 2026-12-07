"use server";

import { redirect } from "next/navigation";
import { getClientIp } from "@/lib/auth/client-ip";
import { linkAccount, safeRedirect } from "@/lib/auth/auth-backend";
import {
  clearPendingToken,
  readPendingToken,
  writeSessionToken,
} from "@/lib/auth/auth-session";

export async function confirmLink(formData: FormData): Promise<void> {
  const pending = await readPendingToken();

  if (!pending) {
    redirect("/login/");
  }

  const passwordValue = formData.get("password");

  if (
    typeof passwordValue !== "string" ||
    passwordValue.length === 0 ||
    passwordValue.length > 256
  ) {
    redirect("/login/link/?error=invalid_request");
  }

  const result = await linkAccount(pending, passwordValue, await getClientIp());
  await clearPendingToken();

  if (result.ok) {
    await writeSessionToken(result.token);
    redirect(safeRedirect(result.redirect));
  }

  if (result.code === "too_many_attempts") {
    redirect("/login/?error=too_many_attempts");
  }

  if (result.code === "bad_password") {
    redirect("/login/?error=password_required");
  }

  redirect("/login/?error=failed");
}
