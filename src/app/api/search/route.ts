import { getWooClient } from "@/lib/woocommerce";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };

  try {
    const url = new URL(request.url);
    const rawQ = url.searchParams.get("q") ?? "";
    const q = rawQ.trim().slice(0, 100);

    if (q.length < 2) {
      return Response.json({ items: [], total: 0 }, { headers });
    }

    const wooClient = getWooClient();
    const productPage = await wooClient.listProducts({
      search: q,
      page: 1,
      perPage: 6,
    });

    const items = productPage.products.map((product) => {
      const price = formatMoney(product.price);
      const regularPrice =
        product.regularPrice.amount > product.price.amount
          ? formatMoney(product.regularPrice)
          : null;

      return {
        id: product.id,
        slug: product.slug,
        name: decodeHtmlEntities(product.name),
        image: product.images[0]?.src ?? null,
        price,
        regularPrice,
      };
    });

    return Response.json(
      { items, total: productPage.total },
      { headers },
    );
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502, headers });
  }
}
