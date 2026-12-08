import type { Metadata } from "next";
import { WishlistView } from "@/components/wishlist/WishlistView";
import { pageTitle } from "@/config/site";

export async function generateMetadata(): Promise<Metadata> {
  return { title: pageTitle("สินค้าที่ถูกใจ", 1) };
}

export default function WishlistPage() {
  return (
    <main className="container-header">
      <h1 className="pt-[87px] pb-[87px] text-center font-head text-[28px] font-semibold text-navy">
        สินค้าที่ถูกใจ
      </h1>
      <WishlistView />
    </main>
  );
}
