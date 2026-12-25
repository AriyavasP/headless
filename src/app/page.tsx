import type { Metadata } from "next";
import { Suspense } from "react";
import { ArticlesBlock } from "@/components/home/ArticlesBlock";
import { BestSellersSection } from "@/components/home/BestSellersSection";
import { BrandMarqueeBlock } from "@/components/home/BrandMarqueeBlock";
import { BrandSection } from "@/components/home/BrandSection";
import { CategoryTilesBlock } from "@/components/home/CategoryTilesBlock";
import { CouponSection } from "@/components/home/CouponSection";
import { CouponSkeleton } from "@/components/home/CouponSkeleton";
import { Faq } from "@/components/home/Faq";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { PromoPopup } from "@/components/home/PromoPopup";
import { PromoSection } from "@/components/home/PromoSection";
import { SectionSkeleton } from "@/components/home/SectionSkeleton";
import { WhyUs } from "@/components/home/WhyUs";
import {
  BEST_SELLER_COUNT,
  articlesSection,
  brandSections,
  faqs,
  heroSlides,
  usps,
} from "@/config/home";
import { strings } from "@/config/strings";

const LAZY_PAINT = "[content-visibility:auto] [contain-intrinsic-size:auto_600px]"; // below-the-fold sections skip layout and paint until near the viewport

export const revalidate = 60; // per-user header state loads client side from /api/shell-state/ so the HTML is the same for every visitor

// `title` rather than `pageTitle()`: the home title is the whole string, without the " | 1577shop" suffix.
export const metadata: Metadata = {
  title: strings.homeTitle,
  description:
    "1577shop ผลิตภัณฑ์เพื่อสุขภาพและความงาม แบรนด์ชั้นนำ พร้อมโปรโมชั่นและจัดส่งทั่วประเทศ",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <h1 className="sr-only">{strings.homeH1}</h1>
      <PromoPopup />
      {/* As live: the hero runs edge to edge with a 16 px gutter, 16 px under the header, outside the content container. */}
      <div className="px-4 pt-4">
        <HeroCarousel slides={heroSlides} />
      </div>
      {/* A section that renders null leaves no element behind, so the flex gap never doubles. */}
      <div className="container-home flex flex-col gap-[60px] pt-4 pb-[60px] md:gap-[90px] md:pt-[106px] md:pb-[90px]">
        <PromoSection />
        {/* the coupon band waits for WooCommerce; it must not hold the rest of the page back */}
        <Suspense fallback={<CouponSkeleton />}>
          <CouponSection />
        </Suspense>
        <Suspense
          fallback={
            <SectionSkeleton
              title={strings.bestSellers}
              subtitle={strings.bestSellersText}
              count={BEST_SELLER_COUNT}
            />
          }
        >
          <BestSellersSection />
        </Suspense>
        <Suspense fallback={null}><BrandMarqueeBlock /></Suspense>
        {brandSections.map((config) => (
          <div key={config.slug} className={LAZY_PAINT}>
            <BrandSection config={config} />
          </div>
        ))}
        <div className={LAZY_PAINT}>
          <CategoryTilesBlock />
        </div>
        <div className={LAZY_PAINT}>
          <Suspense
            fallback={
              <SectionSkeleton
                title={articlesSection.title}
                subtitle={articlesSection.subtitle}
                count={3}
              />
            }
          >
            <ArticlesBlock />
          </Suspense>
        </div>
        <div className={`${LAZY_PAINT} md:-mb-[30px]`}>
          <Faq faqs={faqs} />
        </div>
        <div className={LAZY_PAINT}>
          <WhyUs usps={usps} />
        </div>
      </div>
    </>
  );
}
