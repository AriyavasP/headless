import { getWooClient } from "@/lib/woocommerce";

export const dynamic = "force-dynamic";

/**
 * The home page popup banner, as set by the shop owner in WordPress. The home page itself stays cached and static;
 * the browser asks for the popup after the page has loaded. Any failure means no popup.
 */
export async function GET() {
  try {
    const { popup } = await getWooClient().getSettings();
    return Response.json({ popup }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
  } catch {
    return Response.json({ popup: null }, { headers: { "Cache-Control": "no-store" } });
  }
}
