import type { ReactNode } from "react";
import { Noto_Sans_Thai_Looped } from "next/font/google";
import { AnnouncementBar } from "@/components/shell/AnnouncementBar";
import { Footer } from "@/components/shell/Footer";
import { Header } from "@/components/shell/Header";
import { announcements } from "@/config/announcements";
import { strings } from "@/config/strings";
import "./globals.css";

const font = Noto_Sans_Thai_Looped({
  subsets: ["thai", "latin"],
  variable: "--font-noto-sans-thai-looped",
  display: "swap",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" className={font.variable}>
      <body className="bg-page font-sans">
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
      </body>
    </html>
  );
}
