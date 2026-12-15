import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Anuphan, IBM_Plex_Sans_Thai_Looped, Noto_Sans_Thai, Prompt } from "next/font/google";
import { HeartSprite } from "@/components/icons";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { BackToTop } from "@/components/shell/BackToTop";
import { WishlistSync } from "@/components/wishlist/WishlistSync";
import ShellStateSync from "@/components/shell/ShellStateSync";
import { AnnouncementBar } from "@/components/shell/AnnouncementBar";
import { Footer } from "@/components/shell/Footer";
import { Header } from "@/components/shell/Header";
import { NavigationProgress } from "@/components/shell/NavigationProgress";
import { announcements } from "@/config/announcements";
import { strings } from "@/config/strings";
import "./globals.css";

const body = IBM_Plex_Sans_Thai_Looped({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "600", "700"],
  variable: "--font-body-loaded",
  display: "swap",
});

const head = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  variable: "--font-head-loaded",
  display: "swap",
});

const footer = Prompt({
  subsets: ["thai", "latin"],
  weight: ["600"],
  variable: "--font-footer-loaded",
  preload: false, // below the fold: must not compete with the hero image for first-paint bandwidth
  display: "swap",
});

const anuphan = Anuphan({
  subsets: ["thai", "latin"],
  weight: ["600"],
  variable: "--font-anuphan-loaded",
  preload: false,
  display: "swap",
});

// Tab icon, the same file as the live site's favicon. Pages set their own title and inherit this.
export const metadata: Metadata = {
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
    <html lang="th" className={`${body.variable} ${head.variable} ${footer.variable} ${anuphan.variable}`}>
      <body className="bg-page font-sans text-navy">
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
