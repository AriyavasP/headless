import type { ReactNode } from "react";
import { Noto_Sans_Thai_Looped } from "next/font/google";
import "./globals.css";

const font = Noto_Sans_Thai_Looped({
  subsets: ["thai", "latin"],
  variable: "--font-noto-sans-thai-looped",
  display: "swap",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" className={font.variable}>
      <body className="bg-page font-sans">{children}</body>
    </html>
  );
}
