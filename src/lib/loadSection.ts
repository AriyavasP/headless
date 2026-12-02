import { MappingError, WooError } from "./woocommerce/types";

export type SectionResult<T> =
  | { status: "ok"; items: T[] }
  | { status: "empty" }
  | { status: "error" };

// Only data-layer failures degrade to a section state; any other error is a bug and goes to error.tsx.
export async function loadSection<T>(
  load: () => Promise<T[]>,
): Promise<SectionResult<T>> {
  try {
    const items = await load();
    return items.length === 0 ? { status: "empty" } : { status: "ok", items };
  } catch (error) {
    if (error instanceof WooError || error instanceof MappingError) {
      return { status: "error" };
    }
    throw error;
  }
}
