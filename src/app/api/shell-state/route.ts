import { readCartCount } from '@/lib/woocommerce/cart-session';
import { getCurrentUser } from '@/lib/auth/auth-session';

export const dynamic = 'force-dynamic';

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

    return Response.json({ cartCount, user }, { headers });
  } catch {
    return Response.json({ cartCount: 0, user: null }, { headers });
  }
}
