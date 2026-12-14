import Link from "next/link";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { PriceView } from "@/components/catalogue/PriceView";
import { addToCartLabel, cartStrings, strings } from "@/config/strings";
import { getWooClient } from "@/lib/woocommerce";

export async function EmptyCart() {
  const page = await getWooClient()
    .listProducts({ orderby: "date", page: 1, perPage: 4 })
    .catch(() => null);

  const products = page?.products ?? [];

  return (
    <div className="container-header pt-[78px] pb-[90px]">
      <h1 className="font-head text-[28px] lg:text-[34px] font-semibold leading-[1.21] text-navy">
        {cartStrings.emptyPageTitle}
      </h1>
      <p className="mt-6 text-center leading-[26px]">
        <Link href="/products/" className="text-link underline">
          {cartStrings.emptyCta}
        </Link>
      </p>
      <div aria-hidden="true" className="mt-[10px] text-center text-[22px] leading-[23px] text-slate">
        ···
      </div>
      {products.length > 0 ? (
        <>
          <h2 className="mt-[23px] font-head text-[28px] lg:text-[34px] font-semibold leading-[1.21] text-navy">
            {cartStrings.newInStore}
          </h2>
          <ul className="mt-[18px] grid grid-cols-2 gap-x-[15px] gap-y-[20px] lg:grid-cols-4">
            {products.map((product) => (
              <li key={product.id}>
                <Link href={`/product/${product.slug}/`} className="block">
                  <div className="relative">
                    <img
                      src={product.images[0]?.src ?? "/mock/placeholder.svg"}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full object-cover"
                    />
                    {product.onSale ? (
                      <span className="absolute right-[6px] top-[5px] rounded-pill bg-sale-badge px-[10px] h-[23px] inline-flex items-center text-[11px] font-medium text-white">
                        Sale
                      </span>
                    ) : null}
                  </div>
                  <span className="mt-[11px] block text-center text-[16px] leading-[19px] text-link line-clamp-2">
                    {product.name}
                  </span>
                  <div className="mt-[13px] flex justify-center gap-x-[5px] text-[14px] leading-[23px]">
                    <PriceView product={product} />
                  </div>
                </Link>
                <div className="mt-[13px] flex justify-center">
                  <AddToCartButton
                    productId={product.id}
                    aria-label={addToCartLabel(product.name)}
                    className="inline-flex h-[64px] w-[103px] items-center justify-center rounded-[3px] bg-navy px-3 text-center text-[12px] font-semibold leading-[1.3] text-white"
                  >
                    {strings.addToCart}
                  </AddToCartButton>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
