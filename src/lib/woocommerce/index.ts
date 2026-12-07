// Server-only: read env here and never import this file from a client component.
import type { WooClient } from "./client";
import { createBackendClient } from "./backend";

// All data comes from the Go backend (backend/). It serves mock data until it is given a
// WOOCOMMERCE_BASE_URL, so the app code is the same in every environment.
const DEFAULT_BACKEND_URL = "http://localhost:8080";

export function getWooClient(): WooClient {
  return createBackendClient(process.env.BACKEND_URL || DEFAULT_BACKEND_URL, process.env.BACKEND_API_KEY);
}
