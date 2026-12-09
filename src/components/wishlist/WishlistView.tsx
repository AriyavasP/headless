"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getWishlistProducts } from "@/app/wishlist/actions";
import { ProductCard, type CardProduct } from "@/components/catalogue/ProductCard";
import { readWishlist, subscribeWishlist } from "@/lib/wishlist";

export function WishlistView() {
  const [ids, setIds] = useState<number[]>([]);
  const [products, setProducts] = useState<CardProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let requestId = 0;

    async function load(nextIds: number[]) {
      const currentRequest = ++requestId;
      const nextProducts = await getWishlistProducts(nextIds);
      if (!active || currentRequest !== requestId) return;
      setProducts(nextProducts);
      setLoading(false);
    }

    const sync = () => {
      const nextIds = readWishlist();
      setIds(nextIds);
      void load(nextIds);
    };

    sync();
    const unsubscribe = subscribeWishlist(sync);

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (loading) return null;

  const visibleProducts = products.filter((product) => ids.includes(product.id));

  if (ids.length === 0 || visibleProducts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-center">
        <p className="font-head text-navy">ไม่พบรายการสินค้า</p>
        <Link
          href="/products/"
          className="mb-[90px] mt-[30px] inline-flex h-[51px] items-center justify-center rounded-pill bg-navy px-10 font-head font-semibold text-white"
        >
          กลับไปช้อปปิ้ง
        </Link>
      </div>
    );
  }

  return (
    <div className="-mx-[7.5px] grid grid-cols-2 gap-y-[30px] md:grid-cols-3 lg:-mx-[15px] lg:grid-cols-4">
      {visibleProducts.map((product) => (
        <div key={product.id} className="min-w-0">
          <ProductCard product={product} actions />
        </div>
      ))}
    </div>
  );
}
