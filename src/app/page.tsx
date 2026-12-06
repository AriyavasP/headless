import type { Metadata } from "next";
import { Suspense } from "react";
import { BestSellersSection } from "@/components/home/BestSellersSection";
import { BrandSection } from "@/components/home/BrandSection";
import { CategorySection } from "@/components/home/CategorySection";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { CouponSection } from "@/components/home/CouponSection";
import { ContactSection } from "@/components/home/ContactSection";
import { Faq } from "@/components/home/Faq";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { PromoSection } from "@/components/home/PromoSection";
import { SectionSkeleton } from "@/components/home/SectionSkeleton";
import { WhyUs } from "@/components/home/WhyUs";
import {
  BEST_SELLER_COUNT,
  CATEGORY_SECTION_COUNT,
  brandSections,
  categorySections,
  categoryTiles,
  faqs,
  heroSlides,
  usps,
} from "@/config/home";
import { strings } from "@/config/strings";

export const dynamic = "force-dynamic";

// `title` rather than `pageTitle()`: the home title is the whole string, without the " | 1577shop" suffix.
export const metadata: Metadata = { title: strings.homeTitle };

export default function HomePage() {
  return (
    // Top padding is 15 px at 360 so the three stacked hero cards end within 900 px (UX-001).
    // A section that renders null leaves no element behind, so the flex gap never doubles.
    <div className="container-page flex flex-col gap-[30px] pt-[15px] pb-[30px] lg:gap-10 lg:py-10">
      <h1 className="sr-only">{strings.homeH1}</h1>
      <HeroCarousel slides={heroSlides} />
      <PromoSection />
      <CouponSection />
      <Suspense fallback={<SectionSkeleton title={strings.bestSellers} count={BEST_SELLER_COUNT} />}>
        <BestSellersSection />
      </Suspense>
      {brandSections.map((config) => (
        <BrandSection key={config.slug} config={config} />
      ))}
      <CategoryTiles tiles={categoryTiles} />
      {categorySections.map((config) => (
        <Suspense key={config.slug} fallback={<SectionSkeleton title={config.title} count={CATEGORY_SECTION_COUNT} />}>
          <CategorySection config={config} />
        </Suspense>
      ))}
      <Faq faqs={faqs} />
      <WhyUs usps={usps} />
      <ContactSection />
    </div>
  );
}
