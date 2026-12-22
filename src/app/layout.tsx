import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Noto_Sans_Thai } from "next/font/google";
import { HeartSprite } from "@/components/icons";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { BackToTop } from "@/components/shell/BackToTop";
import { WishlistSync } from "@/components/wishlist/WishlistSync";
import ShellStateSync from "@/components/shell/ShellStateSync";
import { AnnouncementBar } from "@/components/shell/AnnouncementBar";
import { TrustStrip } from "@/components/shell/TrustStrip";
import { Footer } from "@/components/shell/Footer";
import { Header } from "@/components/shell/Header";
import { NavigationProgress } from "@/components/shell/NavigationProgress";
import { GoogleTagManager } from "@/components/analytics/GoogleTagManager";
import { announcements } from "@/config/announcements";
import { isIndexableSite, siteUrl } from "@/config/site";
import { strings } from "@/config/strings";
import { jsonLdString, organizationJsonLd } from "@/lib/seo/seo";
import "./globals.css";

const font = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  variable: "--font-loaded",
  display: "swap",
});

// Tab icon, the same file as the live site's favicon. Pages set their own title and inherit this.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  ...(isIndexableSite() ? {} : { robots: { index: false, follow: false } }),
  description:
    "1577shop ผลิตภัณฑ์เพื่อสุขภาพและความงาม แบรนด์ชั้นนำ พร้อมโปรโมชั่นและจัดส่งทั่วประเทศ",
  icons: {
    icon: [
      { url: "/brand/favicon.webp", sizes: "32x32", type: "image/webp" },
      { url: "/brand/favicon.webp", sizes: "192x192", type: "image/webp" },
    ],
    apple: "/brand/favicon.webp",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" className={font.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(document.cookie.indexOf("rea_signed_in=1")!==-1){document.documentElement.setAttribute("data-signed-in","")}}catch(e){}})()`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLdString(organizationJsonLd(siteUrl())) }}
        />
      </head>
      <body className="bg-page font-sans text-navy">
        <GoogleTagManager />
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <HeartSprite />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-pill focus:bg-white focus:px-4 focus:py-2 focus:font-medium focus:text-navy"
        >
          {strings.skipLink}
        </a>
        <AnnouncementBar slides={announcements} />
        <TrustStrip />
        <Header />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <Footer />
        <CartDrawer />
        <BackToTop />
        <WishlistSync />
        <ShellStateSync />
      </body>
    </html>
  );
}
