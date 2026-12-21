const SIGN_IN_PATHS = ["/login", "/register", "/auth"];

function isUnder(path: string | null | undefined, prefix: string): boolean {
  return typeof path === "string" && (path === prefix || path.startsWith(`${prefix}/`));
}

function isSignInPath(path: string | null | undefined): boolean {
  return SIGN_IN_PATHS.some((prefix) => isUnder(path, prefix));
}

export function shouldSyncOnNavigation(
  before: string | null | undefined,
  pathname: string | null,
): boolean {
  if (before === undefined) {
    return true;
  }

  if (isSignInPath(before)) {
    return true;
  }

  if (isUnder(before, "/account")) {
    return !isUnder(pathname, "/account");
  }

  return false;
}
