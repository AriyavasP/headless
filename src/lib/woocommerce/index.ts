// Server-only: read env here and never import this file from a client component.
import type { WooClient } from "./client";
import { createMockClient } from "./mock/client";

export function getWooClient(): WooClient {
  if (process.env.WOOCOMMERCE_BASE_URL) {
    throw new Error("real WooCommerce client not implemented");
  }
  return createMockClient();
}
