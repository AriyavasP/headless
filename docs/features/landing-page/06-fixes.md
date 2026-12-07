# 06 Fixes (GATE 2, owner: fix all)

| id | result |
|----|--------|
| F-01 | Why-us now "ส่งฟรีทั่วประเทศไทย / ส่งฟรีทุกคำสั่งซื้อในประเทศ". FAQ 2 trimmed to COD and bank/ATM transfer (card and instalments removed until they exist). e2e WHY_US updated. |
| F-02 | Obsolete: BannerCarousel was replaced by the looping 7-slide HeroCarousel and brand banners. No counter left to fix. |
| F-03 | Obsolete for the same reason (no BannerCarousel inset ring). |
| F-04 | Resolved by the redesign: hero labels and alts are the brand names (Trylagina 15X, Minus20 ...). |
| F-05 | Home contact heading renamed "ติดต่อเรา" (strings.contactHeading); e2e and h2 list updated. |
| F-06 | `phoneHref` in config/footer.ts used by Footer and ContactSection (`tel:020000000`); tests updated. |
| F-07 | `swiperShared.ts`: reduced-motion subscription, `isFullyShown`, `OUTLINE_PILL_CLASS`; used by Hero, Deal, Product carousels and SectionError. |
| F-08 | `CardProduct` + `toCardProduct` (first image only, no description) applied in the five server sections; `PriceView`/`getPriceDisplay` take `PricedProduct`. |
| F-09 | `SectionError.headingId` is required; banner region string no longer exists. |

Checks: typecheck, vitest 160 passed, build, full e2e 250 passed / 3 skipped.
