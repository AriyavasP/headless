import { describe, expect, it } from "vitest";
import { isInternalCategory } from "./categories";

describe("isInternalCategory", () => {
  it("returns true for internal categories", () => {
    for (const slug of ["redeem", "uncategorized", "dubleday", "special-price", "mid-year-deal", "flash-special", "clearance-sale"]) {
      expect(isInternalCategory(slug)).toBe(true);
    }
  });

  it("returns false for visible categories", () => {
    for (const slug of ["skincare", "supplements", "special-price-plus", "deals"]) {
      expect(isInternalCategory(slug)).toBe(false);
    }
  });
});
