import { setCartCount } from '@/components/cart/cartCountStore';

type ShellState = { cartCount: number; user: { displayName: string } | null };

let state: ShellState | null = null;
const listeners = new Set<() => void>();
let refreshPromise: Promise<void> | null = null;
let started = false;
let debounceTimeout: ReturnType<typeof setTimeout> | null = null;

export function subscribeShellState(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getShellState() {
  return state;
}

export function getServerShellState() {
  return null;
}

async function doRefreshShellState() {
  try {
    const res = await fetch('/api/shell-state/', { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    // Validate shape strictly
    const isValid = 
      typeof data === 'object' &&
      data !== null &&
      'cartCount' in data &&
      typeof data.cartCount === 'number' &&
      Number.isSafeInteger(data.cartCount) &&
      data.cartCount >= 0 &&
      ('user' in data) &&
      (data.user === null ||
        (typeof data.user === 'object' &&
         data.user !== null &&
         'displayName' in data.user &&
         typeof data.user.displayName === 'string'));
    if (!isValid) return;
    state = { cartCount: data.cartCount, user: data.user };
    setCartCount(data.cartCount);
    listeners.forEach(l => l());
  } catch {
    // failure leaves state unchanged
  }
}

export function refreshShellState() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = doRefreshShellState().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

function debouncedRefresh() {
  if (debounceTimeout) clearTimeout(debounceTimeout);
  debounceTimeout = setTimeout(() => {
    refreshShellState();
  }, 300);
}

function hasNextActionHeader(headersLike: HeadersInit | undefined): boolean {
  if (!headersLike) return false;
  const headers = new Headers(headersLike);
  return headers.has('next-action');
}

export function startShellStateSync() {
  if (started) return;
  started = true;

  // Initial refresh
  refreshShellState();

  // Wrap fetch to detect next-action POSTs
  const originalFetch = window.fetch;
  window.fetch = function(input: RequestInfo | URL, init?: RequestInit) {
    const fetchPromise = originalFetch.call(this, input, init);
    fetchPromise.then(response => {
      const isPost = (init && init.method && init.method.toUpperCase() === 'POST') ||
                     (input instanceof Request && input.method === 'POST');
      if (!isPost) return;

      const fromInit = hasNextActionHeader(init?.headers);
      const fromInput = input instanceof Request ? input.headers.has('next-action') : false;
      if (fromInit || fromInput) {
        debouncedRefresh();
      }
    }).catch(() => {
      // the caller sees the original rejection; this side branch must not raise a second one
    });
    return fetchPromise;
  };

  // Refresh when tab becomes visible
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshShellState();
    }
  });
}
