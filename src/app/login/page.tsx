import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageTitle } from "@/config/site";
import { authStrings, emailAuthStrings } from "@/config/strings";
import { beginLogin } from "@/app/login/actions";
import { passwordSignIn } from "@/app/login/password-actions";
import PasswordField from "@/app/login/PasswordField";
import { getProviders, safeRedirect } from "@/lib/auth/auth-backend";
import { getCurrentUser } from "@/lib/auth/auth-session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: pageTitle(authStrings.loginTitle, 1),
};

const loginHeading = "เข้าสู่ระบบ";
const emailPlaceholder = "อีเมล *";
const passwordPlaceholder = "รหัสผ่าน *";
const forgotPasswordText = "ลืมรหัสผ่านของคุณ?";
const providersDividerLabel = "หรือใช้บัญชีเหล่านี้เข้าสู่ระบบ";
const facebookContinueLabel = "ดำเนินการต่อด้วย Facebook";
const googleContinueLabel = "ดำเนินการต่อด้วย Google";
const lineContinueLabel = "ดำเนินการต่อด้วย Line";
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

const providerLabels: Record<string, string> = {
  google: googleContinueLabel,
  line: lineContinueLabel,
  facebook: facebookContinueLabel,
  mock: authStrings.providerMock,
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

function FacebookIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="white"
    >
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function LineIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="white"
    >
      <path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314" />
    </svg>
  );
}

function ProviderIcon({ provider }: { provider: string }) {
  if (provider === "facebook") {
    return <FacebookIcon />;
  }
  if (provider === "google") {
    return <GoogleIcon />;
  }
  if (provider === "line") {
    return <LineIcon />;
  }
  return null;
}

function providerButtonClass(provider: string): string {
  const base =
    "relative flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[10px] text-[17px] font-medium transition duration-200 ease-out hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 active:brightness-90";

  if (provider === "facebook") {
    return `${base} bg-brand-facebook text-white hover:brightness-95`;
  }
  if (provider === "google") {
    return `${base} border border-border bg-brand-google text-ink hover:border-neutral-400 hover:bg-light-grey`;
  }
  if (provider === "line") {
    return `${base} bg-brand-line text-white hover:brightness-95`;
  }
  return `${base} border border-navy bg-white text-navy hover:bg-navy hover:text-white`;
}

function getLostPasswordUrl(): string | null {
  const rawBase = process.env.WOOCOMMERCE_BASE_URL?.trim();
  if (!rawBase) {
    return null;
  }

  try {
    const base = new URL(rawBase);
    if (base.protocol !== "http:" && base.protocol !== "https:") {
      return null;
    }

    const basePath = base.pathname.replace(/\/+$/, "");
    return `${base.origin}${basePath}/my-account/lost-password/`;
  } catch {
    return null;
  }
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const sp = await searchParams;
  const currentUser = await getCurrentUser();

  if (currentUser.status === "signed-in") {
    redirect("/account/");
  }

  const providers = await getProviders();
  const providerOrder = ["facebook", "google", "line"];
  const sortedProviders = [...providers].sort((a, b) => {
    const indexA = providerOrder.indexOf(a);
    const indexB = providerOrder.indexOf(b);
    if (indexA === -1 && indexB === -1) return 0;
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });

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

            {errorMessage ? (
              <div
                role="alert"
                className="mt-6 rounded-[8px] border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              >
                {errorMessage}
              </div>
            ) : null}

            <form action={passwordSignIn} className="mt-8">
              <input type="hidden" name="redirect" value={redirectTo} />
              <div className="space-y-6">
                <div className="relative">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    placeholder=" "
                    className="peer h-[56px] w-full rounded-pill border border-border bg-white px-5 pt-4 text-[17px] text-navy transition-colors duration-200 ease-out hover:border-navy/50 focus:border-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40"
                  />
                  <label htmlFor="email" className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[17px] text-muted transition-all duration-200 ease-out peer-focus:top-[18px] peer-focus:text-xs peer-focus:text-navy peer-[:not(:placeholder-shown)]:top-[18px] peer-[:not(:placeholder-shown)]:text-xs">{emailPlaceholder}</label>
                </div>

                <div>
                  <PasswordField
                    id="password"
                    name="password"
                    placeholder={passwordPlaceholder}
                    autoComplete="current-password"
                  />
                  {lostPasswordUrl ? (
                    <div className="mt-2 text-right">
                      <a
                        href={lostPasswordUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-base text-muted transition-colors hover:text-navy hover:underline"
                      >
                        {forgotPasswordText}
                      </a>
                    </div>
                  ) : null}
                </div>

                <button
                  type="submit"
                  className="h-[50px] w-full cursor-pointer rounded-[12px] bg-navy text-[17px] font-medium text-white shadow-md transition duration-200 ease-out hover:bg-navy/90 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 active:shadow-md"
                >
                  {emailAuthStrings.signInButton}
                </button>
              </div>
            </form>

            {sortedProviders.length > 0 ? (
              <div className="mt-8">
                <div className="flex items-center gap-3 text-base text-muted">
                  <span className="flex-1 border-t border-border" />
                  <span className="shrink-0">{providersDividerLabel}</span>
                  <span className="flex-1 border-t border-border" />
                </div>
                <div className="mt-4 flex flex-col gap-3">
                  {sortedProviders.map((provider) => (
                    <form key={provider} action={beginLogin}>
                      <input type="hidden" name="provider" value={provider} />
                      <input type="hidden" name="redirect" value={redirectTo} />
                      <button
                        type="submit"
                        className={providerButtonClass(provider)}
                      >
                        <span className="absolute left-[18px] top-1/2 flex -translate-y-1/2">
                          <ProviderIcon provider={provider} />
                        </span>
                        {providerLabels[provider] ?? provider}
                      </button>
                    </form>
                  ))}
                </div>
              </div>
            ) : null}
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
