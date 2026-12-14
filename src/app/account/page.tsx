import type { Metadata } from "next";
import { pageTitle } from "@/config/site";
import { authStrings } from "@/config/strings";

export const metadata: Metadata = { title: pageTitle(authStrings.accountTitle, 1) };

export default function AccountPage() {
  return <div className="min-h-[40px]" />;
}
