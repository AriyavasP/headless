"use server";

import { getProviders } from "@/lib/auth/auth-backend";
import { getLostPasswordUrl } from "@/lib/auth/lost-password";

export async function getLoginModalData(): Promise<{
  providers: string[];
  lostPasswordUrl: string | null;
}> {
  const providers = await getProviders();
  const lostPasswordUrl = getLostPasswordUrl();
  return { providers, lostPasswordUrl };
}
