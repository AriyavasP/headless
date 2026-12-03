import { describe, expect, it } from "vitest";
import { bannerDot, bannerShopNow, strings } from "./strings";

describe("banner and drawer strings", () => {
  it("has the exact new values", () => {
    expect(strings.menuTitle).toBe("เมนู");
    expect(strings.bannerPause).toBe("หยุดเลื่อนอัตโนมัติ");
    expect(strings.barPause).toBe("หยุดข้อความอัตโนมัติ");
    expect(strings.autoplayPlay).toBe("เล่นต่อ");
  });

  it("names the shop-now button with the banner alt", () => {
    expect(bannerShopNow("x")).toBe("ช้อปเลย x");
  });

  it("names each dot by its banner number", () => {
    expect(bannerDot(4)).toBe("ไปที่แบนเนอร์ 4");
  });
});
