import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ExpirableQr } from "@/components/checkout/ExpirableQr";

const useQrExpiredMock = vi.hoisted(() => vi.fn());

vi.mock("@/components/checkout/useQrExpired", () => ({
  useQrExpired: useQrExpiredMock,
}));

describe("ExpirableQr", () => {
  const src = "https://example.com/qr.png";

  it("renders a download link when the QR is not expired", () => {
    useQrExpiredMock.mockReturnValue(false);
    const html = renderToStaticMarkup(
      <ExpirableQr src={src} expiresAt="2026-01-01T00:00:00.000Z" />,
    );

    expect(html).toContain('alt="QR พร้อมเพย์"');
    expect(html).toContain(`href="${src}"`);
    expect(html).toContain('download="qr_code.png"');
    expect(html).toContain("<a ");
    expect(html).not.toContain('aria-hidden="true"');
    expect(html).not.toContain('aria-disabled="true"');
  });

  it("shows the expired overlay and disables download when expired", () => {
    useQrExpiredMock.mockReturnValue(true);
    const html = renderToStaticMarkup(
      <ExpirableQr src={src} expiresAt="2026-01-01T00:00:00.000Z" />,
    );

    expect(html).toContain('alt="QR พร้อมเพย์"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<span aria-disabled="true"');
    expect(html).toContain("ดาวน์โหลด QR");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain('download="qr_code.png"');
  });
});
