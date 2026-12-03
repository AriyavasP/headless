import { describe, expect, it } from "vitest";
import { announcements } from "@/config/announcements";

describe("announcements", () => {
  it("AC-001: shows the three reference messages in order", () => {
    expect(announcements.map((message) => message.text)).toEqual([
      "สมัครสมาชิกใหม่รับทันทีคูปอง ฿150",
      "ลูกค้าเก่ารับคูปอง ฿300",
      "11.11 Sale เริ่มแล้วลดสูงสุดถึง 75%",
    ]);
  });

  it("AC-030: only message 3 carries the คลิกที่นี่ link to /products/", () => {
    expect(announcements[0].link).toBeUndefined();
    expect(announcements[1].link).toBeUndefined();
    expect(announcements[2].link).toEqual({ label: "คลิกที่นี่", href: "/products/" });
  });

  it("AC-001: no message mentions free shipping or a one-day delivery claim", () => {
    for (const message of announcements) {
      expect(message.text).not.toContain("ส่งฟรี");
      expect(message.text).not.toContain("ใน 1 วัน");
    }
  });
});
