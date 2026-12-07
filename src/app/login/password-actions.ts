"use server";

import { redirect } from "next/navigation";
import {
  passwordLogin,
  passwordRegister,
  safeRedirect,
} from "@/lib/auth/auth-backend";
import { getClientIp } from "@/lib/auth/client-ip";
import { writeSessionToken } from "@/lib/auth/auth-session";

const EMAIL_MAX_LENGTH = 254;
const PASSWORD_MAX_LENGTH = 256;
const PASSWORD_MIN_LENGTH = 1;
const REGISTER_PASSWORD_MIN_LENGTH = 8;

function readEmail(formData: FormData): string | null {
  const value = formData.get("email");
  if (typeof value !== "string") {
    return null;
  }

  const email = value.trim();
  if (email.length === 0 || email.length > EMAIL_MAX_LENGTH || !email.includes("@")) {
    return null;
  }

  return email;
}

function readPassword(formData: FormData, minLength: number): string | null {
  const value = formData.get("password");
  if (typeof value !== "string") {
    return null;
  }

  if (value.length < minLength || value.length > PASSWORD_MAX_LENGTH) {
    return null;
  }

  return value;
}

export async function passwordSignIn(formData: FormData): Promise<void> {
  const redirectTo = safeRedirect(formData.get("redirect"));
  const email = readEmail(formData);
  const password = readPassword(formData, PASSWORD_MIN_LENGTH);

  if (!email || !password) {
    redirect(
      `/login/?error=invalid_request&redirect=${encodeURIComponent(redirectTo)}`,
    );
  }

  const clientIp = await getClientIp();
  const result = await passwordLogin({ email, password, clientIp });

  if (!result.ok) {
    redirect(
      `/login/?error=${encodeURIComponent(result.code)}&redirect=${encodeURIComponent(redirectTo)}`,
    );
  }

  await writeSessionToken(result.token);
  redirect(redirectTo);
}

export async function passwordSignUp(formData: FormData): Promise<void> {
  const redirectTo = safeRedirect(formData.get("redirect"));
  const email = readEmail(formData);
  const password = readPassword(formData, REGISTER_PASSWORD_MIN_LENGTH);

  if (!email || !password) {
    redirect(
      `/register/?error=invalid_request&redirect=${encodeURIComponent(redirectTo)}`,
    );
  }

  const clientIp = await getClientIp();
  const result = await passwordRegister({ email, password, clientIp });

  if (!result.ok) {
    redirect(
      `/register/?error=${encodeURIComponent(result.code)}&redirect=${encodeURIComponent(redirectTo)}`,
    );
  }

  await writeSessionToken(result.token);
  redirect(redirectTo);
}
