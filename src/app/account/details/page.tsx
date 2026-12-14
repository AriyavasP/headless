import type { Metadata } from "next";
import { pageTitle } from "@/config/site";
import { authStrings } from "@/config/strings";
import { getProfile } from "@/lib/account/data";
import { getCurrentUser } from "@/lib/auth/auth-session";
import { DetailsForm } from "./DetailsForm";

export const metadata: Metadata = { title: pageTitle(authStrings.menuAccountDetails, 1) };

export default async function DetailsPage() {
  const currentUser = await getCurrentUser();
  const name = currentUser.status === "signed-in" ? currentUser.user.displayName : "";
  return <DetailsForm profile={await getProfile(name)} />;
}
