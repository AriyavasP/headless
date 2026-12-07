// Server-only: read env here and never import this file from a client component.
import type { WooClient } from "./client";
import { createBackendClient } from "./backend";
import { createMockClient } from "./mock/client";

// BACKEND_URL points at the Go service in backend/; without it the app runs on mock data.
export function getWooClient(): WooClient {
  if (process.env.BACKEND_URL) {
    return createBackendClient(process.env.BACKEND_URL, process.env.BACKEND_API_KEY);
  }
  return createMockClient();
}
