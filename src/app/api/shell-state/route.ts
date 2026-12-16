import { readCartCount } from '@/lib/woocommerce/cart-session';
import { getCurrentUser } from '@/lib/auth/auth-session';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

const SIGNED_IN_HINT_COOKIE = 'rea_signed_in';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export async function GET() {
  const headers = {
    'Cache-Control': 'private, no-store',
    'Vary': 'Cookie',
  };

  try {
    const cartCount = await readCartCount();
    const currentUser = await getCurrentUser();
    const user = currentUser.status === 'signed-in'
      ? { displayName: currentUser.user.displayName }
      : null;

    const cookieStore = await cookies();
    if (currentUser.status === 'signed-in') {
      cookieStore.set(SIGNED_IN_HINT_COOKIE, '1', {
        httpOnly: false,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: SESSION_MAX_AGE,
      });
    } else {
      cookieStore.set(SIGNED_IN_HINT_COOKIE, '', {
        httpOnly: false,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 0,
      });
    }

    return Response.json({ cartCount, user }, { headers });
  } catch {
    return Response.json({ cartCount: 0, user: null }, { headers });
  }
}
