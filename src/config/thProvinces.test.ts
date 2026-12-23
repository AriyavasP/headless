import { describe, expect, it } from "vitest";
import { TH_PROVINCE_NAMES_EN } from "./thProvinceNamesEn";
import { findProvinceCode, provinceDisplayName, TH_PROVINCES } from "./thProvinces";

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

describe("findProvinceCode", () => {
  it("matches province codes case-insensitively", () => {
    expect(findProvinceCode("TH-10")).toBe("TH-10");
    expect(findProvinceCode("th-10")).toBe("TH-10");
  });

  it("matches bare two digit codes", () => {
    expect(findProvinceCode("10")).toBe("TH-10");
    expect(findProvinceCode("50")).toBe("TH-50");
  });

  it("matches Thai names and names with a province prefix", () => {
    expect(findProvinceCode("เชียงใหม่")).toBe("TH-50");
    expect(findProvinceCode("จังหวัดเชียงใหม่")).toBe("TH-50");
  });

  it("matches English names", () => {
    expect(findProvinceCode("Bangkok")).toBe("TH-10");
    expect(findProvinceCode("Ayutthaya")).toBe("TH-14");
    expect(findProvinceCode("Buri Ram")).toBe("TH-31");
  });

  it("matches English names ignoring case and repeated or surrounding whitespace", () => {
    expect(findProvinceCode(" bUri  rAm ")).toBe("TH-31");
    expect(findProvinceCode("CHIANG   MAI")).toBe("TH-50");
  });

  it("matches Bangkok aliases", () => {
    expect(findProvinceCode("กรุงเทพ")).toBe("TH-10");
    expect(findProvinceCode("กรุงเทพฯ")).toBe("TH-10");
    expect(findProvinceCode("กรุงเทพมหานคร")).toBe("TH-10");
  });

  it("returns an empty string when no province matches", () => {
    expect(findProvinceCode("Atlantis")).toBe("");
    expect(findProvinceCode("")).toBe("");
    expect(findProvinceCode("   ")).toBe("");
    expect(findProvinceCode(null)).toBe("");
    expect(findProvinceCode(undefined)).toBe("");
  });

  it("has exactly the same 77 codes in TH_PROVINCE_NAMES_EN as TH_PROVINCES", () => {
    const provinceCodes = TH_PROVINCES.map((province) => province.code).sort();
    const englishCodes = Object.keys(TH_PROVINCE_NAMES_EN).sort();

    expect(englishCodes).toHaveLength(77);
    expect(englishCodes).toEqual(provinceCodes);
  });

  it("round trips every province name, code, and English name", () => {
    for (const entry of TH_PROVINCES) {
      expect(findProvinceCode(entry.name)).toBe(entry.code);
      expect(findProvinceCode(entry.code)).toBe(entry.code);
      expect(findProvinceCode(TH_PROVINCE_NAMES_EN[entry.code])).toBe(entry.code);
    }
  });
});

describe("provinceDisplayName", () => {
  it("returns the Thai name for an English label", () => {
    expect(provinceDisplayName("Chiang Mai")).toBe("เชียงใหม่");
  });

  it("returns the Thai name for a province code", () => {
    expect(provinceDisplayName("TH-50")).toBe("เชียงใหม่");
  });

  it("returns a Thai name unchanged", () => {
    expect(provinceDisplayName("เชียงใหม่")).toBe("เชียงใหม่");
  });

  it("handles a province name with a province prefix", () => {
    expect(provinceDisplayName("จังหวัดเชียงใหม่")).toBe("เชียงใหม่");
  });

  it("maps Bangkok aliases to the full Thai name", () => {
    expect(provinceDisplayName("กรุงเทพ")).toBe("กรุงเทพมหานคร");
  });

  it("returns unknown text trimmed", () => {
    expect(provinceDisplayName("  Atlantis ")).toBe("Atlantis");
  });

  it("returns an empty string for empty, whitespace, null, or undefined input", () => {
    expect(provinceDisplayName("")).toBe("");
    expect(provinceDisplayName("   ")).toBe("");
    expect(provinceDisplayName(null)).toBe("");
    expect(provinceDisplayName(undefined)).toBe("");
  });

  it("round trips every province from its code and Thai name to its Thai name", () => {
    for (const entry of TH_PROVINCES) {
      expect(provinceDisplayName(entry.code)).toBe(entry.name);
      expect(provinceDisplayName(entry.name)).toBe(entry.name);
    }
  });
});
