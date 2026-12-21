// @vitest-environment node
import { describe, expect, it } from "vitest";
import { orderStatusLabel } from "./order-status";

describe("orderStatusLabel", () => {
  it("maps known status slugs to Thai", () => {
    expect(orderStatusLabel("pending", "fallback")).toBe("รอชำระเงิน");
    expect(orderStatusLabel("processing", "fallback")).toBe("กำลังดำเนินการ");
    expect(orderStatusLabel("on-hold", "fallback")).toBe("รอตรวจสอบการชำระเงิน");
    expect(orderStatusLabel("completed", "fallback")).toBe("ชำระเงินสำเร็จ");
    expect(orderStatusLabel("cancelled", "fallback")).toBe("ยกเลิก");
    expect(orderStatusLabel("refunded", "fallback")).toBe("คืนเงินแล้ว");
    expect(orderStatusLabel("failed", "fallback")).toBe("ชำระเงินไม่สำเร็จ");
    expect(orderStatusLabel("checkout-draft", "fallback")).toBe("ฉบับร่าง");
  });

  it("normalizes status slugs", () => {
    expect(orderStatusLabel("wc-processing", "fallback")).toBe("กำลังดำเนินการ");
    expect(orderStatusLabel(" Processing ", "fallback")).toBe("กำลังดำเนินการ");
  });

  it("returns the fallback for unknown or empty status slugs", () => {
    expect(orderStatusLabel("unknown-status", "Backend label")).toBe("Backend label");
    expect(orderStatusLabel("", "Backend label")).toBe("Backend label");
  });
});
