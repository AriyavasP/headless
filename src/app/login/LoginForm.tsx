import Link from "next/link";
import type { ReactNode } from "react";
import { beginLogin } from "@/app/login/actions";
import { passwordSignIn } from "@/app/login/password-actions";
import PasswordField from "@/app/login/PasswordField";
import InlineSignInForm from "@/app/login/InlineSignInForm";
import { authStrings, emailAuthStrings } from "@/config/strings";

const emailPlaceholder = "อีเมล *";
const passwordPlaceholder = "รหัสผ่าน *";
const forgotPasswordText = "ลืมรหัสผ่านของคุณ?";
const providersDividerLabel = "หรือใช้บัญชีเหล่านี้เข้าสู่ระบบ";
const facebookContinueLabel = "ดำเนินการต่อด้วย Facebook";
const googleContinueLabel = "ดำเนินการต่อด้วย Google";
const lineContinueLabel = "ดำเนินการต่อด้วย Line";

const providerLabels: Record<string, string> = {
  google: googleContinueLabel,
  line: lineContinueLabel,
  facebook: facebookContinueLabel,
  mock: authStrings.providerMock,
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

function providerButtonClass(
  provider: string,
  variant: "page" | "modal" = "page",
): string {
  if (variant === "modal") {
    const base =
      "relative flex h-[50px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-pill px-4 text-center text-[15px] font-semibold leading-tight transition duration-200 ease-out min-[360px]:text-[16px] focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 active:brightness-90 sm:px-14 sm:text-[17px]";

    if (provider === "facebook") {
      return `${base} bg-brand-facebook text-white hover:brightness-95`;
    }
    if (provider === "google") {
      return `${base} border border-icon-grey bg-brand-google text-ink hover:bg-light-grey`;
    }
    if (provider === "line") {
      return `${base} bg-brand-line text-white hover:brightness-95`;
    }
    return `${base} border border-navy bg-white text-navy hover:bg-navy hover:text-white`;
  }

  const base =
    "relative flex h-[48px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[10px] px-4 text-center text-[15px] font-medium leading-tight transition duration-200 ease-out min-[360px]:text-[16px] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 active:brightness-90 sm:px-14 sm:text-[17px]";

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

type LoginFormProps = {
  providers: string[];
  redirectTo: string;
  errorMessage?: string | null;
  lostPasswordUrl?: string | null;
  idPrefix?: string;
  variant?: "page" | "modal";
  lineFirst?: boolean;
};

function SignInForm({ isModal, children }: { isModal: boolean; children: ReactNode }) {
  if (isModal) {
    return <InlineSignInForm className="mt-6">{children}</InlineSignInForm>;
  }
  return (
    <form action={passwordSignIn} className="mt-8">
      {children}
    </form>
  );
}

export default function LoginForm({
  providers,
  redirectTo,
  errorMessage,
  lostPasswordUrl,
  idPrefix,
  variant = "page",
  lineFirst = false,
}: LoginFormProps) {
  const isModal = variant === "modal";
  const providerOrder = lineFirst
    ? ["line", "facebook", "google"]
    : ["facebook", "google", "line"];
  const sortedProviders = [...providers].sort((a, b) => {
    const indexA = providerOrder.indexOf(a);
    const indexB = providerOrder.indexOf(b);
    if (indexA === -1 && indexB === -1) return 0;
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });

  const emailId = `${idPrefix ?? ""}email`;
  const passwordId = `${idPrefix ?? ""}password`;

  return (
    <>
      {errorMessage ? (
        <div
          role="alert"
          className={
            isModal
              ? "mt-4 rounded-[8px] border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              : "mt-6 rounded-[8px] border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          }
        >
          {errorMessage}
        </div>
      ) : null}

      <SignInForm isModal={isModal}>
        <input type="hidden" name="redirect" value={redirectTo} />
        <div className={isModal ? "space-y-4" : "space-y-6"}>
          <div className="relative">
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              placeholder=" "
              className={`peer w-full rounded-pill border border-border bg-white px-5 text-[17px] text-navy transition-colors duration-200 ease-out hover:border-navy/50 focus:border-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 ${
                isModal ? "h-[50px] pt-3.5" : "h-[56px] pt-4"
              }`}
            />
            <label
              htmlFor={emailId}
              className={`pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-[17px] text-muted transition-all duration-200 ease-out ${
                isModal
                  ? "peer-focus:top-[16px] peer-focus:text-xs peer-focus:text-navy peer-[:not(:placeholder-shown)]:top-[16px] peer-[:not(:placeholder-shown)]:text-xs"
                  : "peer-focus:top-[18px] peer-focus:text-xs peer-focus:text-navy peer-[:not(:placeholder-shown)]:top-[18px] peer-[:not(:placeholder-shown)]:text-xs"
              }`}
            >
              {emailPlaceholder}
            </label>
          </div>

          <div>
            <PasswordField
              id={passwordId}
              name="password"
              placeholder={passwordPlaceholder}
              autoComplete="current-password"
              compact={isModal}
            />
            {lostPasswordUrl ? (
              <div
                className={
                  isModal ? "mt-3 mb-5 text-right" : "mt-2 text-right"
                }
              >
                <a
                  href={lostPasswordUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={
                    isModal
                      ? "text-base text-ink transition-colors hover:underline"
                      : "text-base text-muted transition-colors hover:text-navy hover:underline"
                  }
                >
                  {forgotPasswordText}
                </a>
              </div>
            ) : null}
          </div>

          <button
            type="submit"
            className={
              isModal
                ? "mt-0 h-[50px] w-full cursor-pointer rounded-pill bg-navy text-[17px] font-semibold text-white transition duration-200 ease-out hover:bg-navy/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 motion-safe:active:scale-[0.99]"
                : "h-[50px] w-full cursor-pointer rounded-[12px] bg-navy text-[17px] font-medium text-white shadow-md transition duration-200 ease-out hover:bg-navy/90 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/40 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 active:shadow-md"
            }
          >
            {emailAuthStrings.signInButton}
          </button>
        </div>
      </SignInForm>

      {isModal ? (
        <Link
          href={`/register/?redirect=${encodeURIComponent(redirectTo)}`}
          className="mt-[10px] flex h-[50px] w-full cursor-pointer items-center justify-center rounded-pill border border-navy bg-[linear-gradient(var(--color-navy),var(--color-navy))] bg-[length:0%_100%] bg-left bg-no-repeat text-[17px] font-semibold text-navy transition-[background-size,color] duration-300 ease-out hover:bg-[length:100%_100%] hover:text-white"
        >
          สร้างบัญชีใหม่
        </Link>
      ) : null}

      {sortedProviders.length > 0 ? (
        <div className={isModal ? "mt-0" : "mt-8"}>
          {isModal ? (
            <p className="mt-4 mb-[18px] text-center text-base text-navy">
              {providersDividerLabel}
            </p>
          ) : (
            <div className="flex items-center gap-3 text-base text-muted">
              <span className="flex-1 border-t border-border" />
              <span className="shrink-0">{providersDividerLabel}</span>
              <span className="flex-1 border-t border-border" />
            </div>
          )}
          <div
            className={
              isModal ? "flex flex-col gap-[10px]" : "mt-4 flex flex-col gap-3"
            }
          >
            {sortedProviders.map((provider) => (
              <form key={provider} action={beginLogin}>
                <input type="hidden" name="provider" value={provider} />
                <input type="hidden" name="redirect" value={redirectTo} />
                <button
                  type="submit"
                  className={providerButtonClass(provider, variant)}
                >
                  <span
                    className={
                      isModal
                        ? "flex shrink-0 sm:absolute sm:left-[14px] sm:top-1/2 sm:-translate-y-1/2"
                        : "flex shrink-0 sm:absolute sm:left-[18px] sm:top-1/2 sm:-translate-y-1/2"
                    }
                  >
                    <ProviderIcon provider={provider} />
                  </span>
                  <span className="min-w-0">
                    {providerLabels[provider] ?? provider}
                  </span>
                </button>
              </form>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
