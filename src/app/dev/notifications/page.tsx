import { notFound } from "next/navigation";
import PreviewClient from "./PreviewClient";

export const metadata = {
  title: "Notification preview",
  robots: { index: false, follow: false },
};

export default function DevNotificationsPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <PreviewClient />;
}
