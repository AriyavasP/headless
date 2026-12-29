import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  SavedAddressPicker,
  SavedAddressSummary,
} from "@/components/checkout/SavedAddressPicker";
import type { SavedCheckoutAddress } from "@/lib/account/data";

const address = {
  id: "shipping",
  title: "บ้าน",
  firstName: "สมชาย",
  lastName: "ใจดี",
  address1: "123/45 ถนนสุขุมวิท",
  subdistrict: "แขวงคลองเตย",
  district: "เขตคลองเตย",
  province: "กรุงเทพมหานคร",
  postcode: "10110",
  phone: "0812345678",
  email: "somchai@example.com",
} satisfies SavedCheckoutAddress;

describe("SavedAddressPicker", () => {
  it("renders the saved address fields and selected state", () => {
    const html = renderToStaticMarkup(
      <SavedAddressPicker
        addresses={[address]}
        selected="shipping"
        onSelect={() => {}}
      />,
    );

    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="เลือกที่อยู่จัดส่ง"');
    expect(html).toContain("บ้าน");
    expect(html).toContain("ชื่อ:");
    expect(html).toContain("สมชาย ใจดี");
    expect(html).toContain("ที่อยู่:");
    expect(html).toContain("123/45 ถนนสุขุมวิท");
    expect(html).toContain("แขวง / ตำบล:");
    expect(html).toContain("แขวงคลองเตย");
    expect(html).toContain("เขต / อำเภอ:");
    expect(html).toContain("เขตคลองเตย");
    expect(html).toContain("จังหวัด:");
    expect(html).toContain("กรุงเทพมหานคร");
    expect(html).toContain("รหัสไปรษณีย์:");
    expect(html).toContain("10110");
    expect(html).toContain("โทรศัพท์:");
    expect(html).toContain("0812345678");
    expect(html).toContain("ใช้ที่อยู่ใหม่");
    expect(html).toContain(
      "กรอกที่อยู่ใหม่สำหรับคำสั่งซื้อนี้ ไม่บันทึกเข้าบัญชี",
    );
    expect(html).toContain("border-navy bg-page");
    expect(html.match(/checked=""/g)).toHaveLength(1);
  });

  it("shows the Thai province name for English and code values", () => {
    const html = renderToStaticMarkup(
      <SavedAddressPicker
        addresses={[
          { ...address, id: "shipping", title: "กรุงเทพ", province: "Bangkok" },
          { ...address, id: "billing", title: "รหัส", province: "TH-10" },
        ]}
        selected="shipping"
        onSelect={() => {}}
      />,
    );

    expect(html.match(/กรุงเทพมหานคร/g)).toHaveLength(2);
    expect(html).not.toContain("Bangkok");
    expect(html).not.toContain("TH-10");
  });

  it("shows only the new address option when there are no saved addresses", () => {
    const html = renderToStaticMarkup(
      <SavedAddressPicker
        addresses={[]}
        selected="new"
        onSelect={() => {}}
      />,
    );

    expect(html).toContain("ใช้ที่อยู่ใหม่");
    expect(html).toContain(
      "กรอกที่อยู่ใหม่สำหรับคำสั่งซื้อนี้ ไม่บันทึกเข้าบัญชี",
    );
    expect(html).toContain("border-navy bg-page");
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html).not.toContain("ชื่อ:");
  });
});

describe("SavedAddressSummary", () => {
  it("renders the saved address summary and edit button", () => {
    const html = renderToStaticMarkup(
      <SavedAddressSummary address={address} onEdit={() => {}} />,
    );

    expect(html).toContain("สมชาย ใจดี");
    expect(html).toContain(
      "123/45 ถนนสุขุมวิท, แขวงคลองเตย, เขตคลองเตย, กรุงเทพมหานคร, 10110, ไทย, 0812345678",
    );
    expect(html).toContain("แก้ไข");
  });

  it("shows the Thai province name in the summary", () => {
    const html = renderToStaticMarkup(
      <SavedAddressSummary
        address={{ ...address, province: "TH-10" }}
        onEdit={() => {}}
      />,
    );

    expect(html).toContain(
      "123/45 ถนนสุขุมวิท, แขวงคลองเตย, เขตคลองเตย, กรุงเทพมหานคร, 10110, ไทย, 0812345678",
    );
    expect(html).not.toContain("TH-10");
  });

  it("omits empty address parts in the summary", () => {
    const emptyAddress = {
      ...address,
      firstName: "",
      lastName: "",
      address1: "",
      subdistrict: "",
      district: "",
      province: "",
      postcode: "",
      phone: "",
    } as SavedCheckoutAddress;

    const html = renderToStaticMarkup(
      <SavedAddressSummary address={emptyAddress} onEdit={() => {}} />,
    );

    expect(html).toContain("<p>ไทย</p>");
    expect(html).not.toContain("กรุงเทพมหานคร");
  });
});
