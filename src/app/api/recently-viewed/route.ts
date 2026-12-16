import { getWooClient } from "@/lib/woocommerce";
import { toCardProduct } from "@/components/catalogue/ProductCard";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };

  try {
    const url = new URL(request.url);
    const rawIds = url.searchParams.get("ids") ?? "";
    const seen = new Set<number>();
    const ids: number[] = [];

    for (const part of rawIds.split(",")) {
      const value = part.trim();
      if (!/^\d+$/.test(value)) continue;

      const id = Number(value);
      if (!Number.isSafeInteger(id) || id <= 0 || seen.has(id)) continue;

      seen.add(id);
      ids.push(id);
      if (ids.length === 15) break;
    }

    if (ids.length === 0) {
      return Response.json({ items: [] }, { headers });
    }

    const productPage = await getWooClient().listProducts({
      ids,
      page: 1,
      perPage: 15,
    });

    return Response.json(
      { items: productPage.products.map(toCardProduct) },
      { headers },
    );
  } catch {
    return Response.json({ items: [] }, { status: 502, headers });
  }
}
