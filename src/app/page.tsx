import type { Metadata } from "next";
import { Suspense } from "react";
import { ArticlesSection } from "@/components/home/ArticlesSection";
import { BestSellersSection } from "@/components/home/BestSellersSection";
import { BrandSection } from "@/components/home/BrandSection";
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
  articles,
  articlesSection,
  brandSections,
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
    <>
      <h1 className="sr-only">{strings.homeH1}</h1>
      {/* As live: the hero runs edge to edge with a 16 px gutter, 16 px under the header, outside the content container. */}
      <div className="px-4 pt-4">
        <HeroCarousel slides={heroSlides} />
      </div>
      {/* A section that renders null leaves no element behind, so the flex gap never doubles. */}
      <div className="container-home flex flex-col gap-[30px] pt-[30px] pb-[30px] lg:gap-10 lg:pt-[106px] lg:pb-[90px]">
        <PromoSection />
        <CouponSection />
        <Suspense
          fallback={
            <SectionSkeleton
              title={strings.bestSellers}
              count={BEST_SELLER_COUNT}
            />
          }
        >
          <BestSellersSection />
        </Suspense>
        {brandSections.map((config) => (
          <BrandSection key={config.slug} config={config} />
        ))}
        <CategoryTiles tiles={categoryTiles} />
        <ArticlesSection
          title={articlesSection.title}
          subtitle={articlesSection.subtitle}
          articles={articles}
        />
        <Faq faqs={faqs} />
        <WhyUs usps={usps} />
        <ContactSection />
      </div>
    </>
  );
}
