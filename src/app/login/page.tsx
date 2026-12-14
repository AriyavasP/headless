import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { authStrings, emailAuthStrings } from "@/config/strings";
import { getProviders, safeRedirect } from "@/lib/auth/auth-backend";
import { getCurrentUser } from "@/lib/auth/auth-session";
import { getLostPasswordUrl } from "@/lib/auth/lost-password";
import LoginForm from "@/app/login/LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(authStrings.loginTitle, 1),
};

const loginHeading = "เข้าสู่ระบบ";
const newCustomerHeading = "ลูกค้าใหม่";
const newCustomerText =
  "สมัครสมาชิกเพื่อรับสิทธิพิเศษเฉพาะสมาชิกเว็บไซต์ 1577Shop";
const registerButtonLabel = "สร้างบัญชีใหม่";

type LoginSearchParams = Promise<{
  error?: string | string[];
  redirect?: string | string[];
}>;

type LoginPageProps = {
  searchParams: LoginSearchParams;
};

const errorMessages: Record<string, string> = {
  cancelled: authStrings.errorCancelled,
  invalid_state: authStrings.errorInvalidState,
  password_required: authStrings.errorPasswordRequired,
  email_required: authStrings.errorEmailRequired,
  failed: authStrings.errorFailed,
  unavailable: authStrings.errorUnavailable,
  invalid_credentials: emailAuthStrings.errorInvalidCredentials,
  register_failed: emailAuthStrings.errorRegisterFailed,
  invalid_request: emailAuthStrings.errorInvalidRequest,
  too_many_attempts: emailAuthStrings.errorTooManyAttempts,
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const sp = await searchParams;
  const currentUser = await getCurrentUser();

  if (currentUser.status === "signed-in") {
    // A gate (checkout, collect coupon) sends visitors here with ?redirect=; once signed in, send them back.
    redirect(typeof sp.redirect === "string" ? safeRedirect(sp.redirect) : "/account/");
  }

  const providers = await getProviders();
  const redirectTo = safeRedirect(sp.redirect);
  const errorCode = typeof sp.error === "string" ? sp.error : undefined;
  const errorMessage =
    errorCode !== undefined
      ? errorMessages[errorCode] ?? authStrings.errorFailed
      : null;
  const registerHref = `/register/?redirect=${encodeURIComponent(redirectTo)}`;
  const lostPasswordUrl = getLostPasswordUrl();

  return (
    <main className="container-page">
      <h1 className="pt-[87px] pb-[87px] text-center font-head text-[28px] font-semibold text-navy">
        {authStrings.loginTitle}
      </h1>

      <div className="mx-2.5 mb-16 w-auto max-w-[1000px] rounded-[24px] border border-border bg-white p-6 lg:p-9 lg:mx-auto lg:mb-[87px] lg:w-full">
        <div className="grid gap-10 lg:grid-cols-[1fr_461px] lg:gap-[60px]">
          <div>
            <h2 className="font-head text-[26px] font-medium text-navy">
              {loginHeading}
            </h2>
            <div className="mt-2 h-[3px] w-9 bg-coupon" />

            <LoginForm
              providers={providers}
              redirectTo={redirectTo}
              errorMessage={errorMessage}
              lostPasswordUrl={lostPasswordUrl}
            />
          </div>

          <div className="flex flex-col justify-center rounded-[16px] bg-panel-soft p-8">
            <h2 className="font-head text-[26px] font-medium text-navy">
              {newCustomerHeading}
            </h2>
            <div className="mt-2 h-[3px] w-9 bg-coupon" />
            <p className="my-5 text-sm text-body">{newCustomerText}</p>
            <Link
              href={registerHref}
              className="flex h-[44px] w-full cursor-pointer items-center justify-center rounded-[8px] border border-navy bg-[linear-gradient(var(--color-navy),var(--color-navy))] bg-[length:0%_100%] bg-left bg-no-repeat text-[17px] font-medium text-navy transition-[background-size,color,transform] duration-300 ease-out hover:bg-[length:100%_100%] hover:text-white motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0"
            >
              {registerButtonLabel}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
