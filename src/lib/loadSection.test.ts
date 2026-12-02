import { describe, expect, it } from "vitest";
import { loadSection } from "./loadSection";
import { MappingError, WooError } from "./woocommerce/types";

describe("loadSection", () => {
  it("returns the items when the loader yields some", async () => {
    expect(await loadSection(async () => [1, 2])).toEqual({
      status: "ok",
      items: [1, 2],
    });
  });

  it("returns empty for zero items", async () => {
    expect(await loadSection(async () => [])).toEqual({ status: "empty" });
  });

  it("maps WooError to error", async () => {
    const result = await loadSection(async () => {
      throw new WooError("products: upstream");
    });
    expect(result).toEqual({ status: "error" });
  });

  it("maps MappingError to error", async () => {
    const result = await loadSection(async () => {
      throw new MappingError("product: price");
    });
    expect(result).toEqual({ status: "error" });
  });

  it("rethrows any other error", async () => {
    await expect(
      loadSection(async () => {
        throw new TypeError("bug");
      }),
    ).rejects.toThrow(TypeError);
  });
});
