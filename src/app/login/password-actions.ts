"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  completeSignup,
  passwordLogin,
  requestSignup,
  safeRedirect,
} from "@/lib/auth/auth-backend";
import { getClientIp } from "@/lib/auth/client-ip";
import { writeSessionToken } from "@/lib/auth/auth-session";
import {
  decodeSignup,
  SIGNUP_COOKIE,
  SIGNUP_COOKIE_OPTIONS,
} from "@/lib/auth/signup-access";
import { authStrings, emailAuthStrings } from "@/config/strings";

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

function readPasswordValue(
  formData: FormData,
  name: string,
  minLength: number,
): string | null {
  const value = formData.get(name);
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
  const password = readPasswordValue(formData, "password", PASSWORD_MIN_LENGTH);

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

  if (!email) {
    redirect(
      `/register/?error=invalid_request&redirect=${encodeURIComponent(redirectTo)}`,
    );
  }

  const clientIp = await getClientIp();
  const result = await requestSignup({ email, clientIp });

  if (!result.ok) {
    redirect(
      `/register/?error=${encodeURIComponent(result.code)}&redirect=${encodeURIComponent(redirectTo)}`,
    );
  }

  redirect(`/register/?sent=1&redirect=${encodeURIComponent(redirectTo)}`);
}

export async function completeSignUp(formData: FormData): Promise<void> {
  const store = await cookies();
  const signup = decodeSignup(store.get(SIGNUP_COOKIE)?.value);

  if (signup === null) {
    store.delete({
      name: SIGNUP_COOKIE,
      path: SIGNUP_COOKIE_OPTIONS.path,
    });
    redirect("/register/verify/?error=invalid_token");
  }

  const password = readPasswordValue(
    formData,
    "password",
    REGISTER_PASSWORD_MIN_LENGTH,
  );
  const confirm = readPasswordValue(
    formData,
    "confirm",
    REGISTER_PASSWORD_MIN_LENGTH,
  );

  if (password === null || confirm === null) {
    redirect("/register/verify/?error=invalid_request");
  }

  if (password !== confirm) {
    redirect("/register/verify/?error=password_mismatch");
  }

  const clientIp = await getClientIp();
  const result = await completeSignup({
    id: signup.id,
    token: signup.token,
    password,
    clientIp,
  });

  if (!result.ok) {
    if (result.code === "invalid_token") {
      store.delete({
        name: SIGNUP_COOKIE,
        path: SIGNUP_COOKIE_OPTIONS.path,
      });
      redirect("/register/verify/?error=invalid_token");
    }

    redirect(`/register/verify/?error=${encodeURIComponent(result.code)}`);
  }

  store.delete({
    name: SIGNUP_COOKIE,
    path: SIGNUP_COOKIE_OPTIONS.path,
  });
  await writeSessionToken(result.token);
  redirect(safeRedirect(result.redirect));
}

export type InlineSignInState = { error: string | null };

// The login popup keeps the shopper where they are: a wrong password shows a message in the popup
// instead of sending them to /login/.
export async function passwordSignInInline(
  _previous: InlineSignInState,
  formData: FormData,
): Promise<InlineSignInState> {
  const redirectTo = safeRedirect(formData.get("redirect"));
  const email = readEmail(formData);
  const password = readPasswordValue(formData, "password", PASSWORD_MIN_LENGTH);

  if (!email || !password) {
    return { error: emailAuthStrings.errorInvalidRequest };
  }

  const clientIp = await getClientIp();
  const result = await passwordLogin({ email, password, clientIp });

  if (!result.ok) {
    const messages: Record<string, string> = {
      invalid_credentials: emailAuthStrings.errorInvalidCredentials,
      too_many_attempts: emailAuthStrings.errorTooManyAttempts,
      invalid_request: emailAuthStrings.errorInvalidRequest,
    };
    return { error: messages[result.code] ?? authStrings.errorFailed };
  }

  await writeSessionToken(result.token);
  redirect(redirectTo);
}
