import { describe, expect, it } from "vitest";
import { TH_PROVINCES } from "./thProvinces";

describe("TH_PROVINCES", () => {
  it("has 77 unique codes in the expected format", () => {
    expect(TH_PROVINCES).toHaveLength(77);

    const codes = TH_PROVINCES.map((province) => province.code);

    expect(new Set(codes).size).toBe(77);
    expect(codes.every((code) => /^TH-\d{2}$/.test(code))).toBe(true);
  });

  it("has non-empty unique names", () => {
    const names = TH_PROVINCES.map((province) => province.name);

    expect(names.every((name) => name.trim().length > 0)).toBe(true);
    expect(new Set(names).size).toBe(77);
  });
});
