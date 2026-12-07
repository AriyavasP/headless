// Placeholder company details until the owner supplies real ones (reserved example domains only).
export const company = {
  name: "บริษัท ตัวอย่าง จำกัด",
  address: "123 ถนนตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพมหานคร 10000",
  phone: "02-000-0000",
  email: "contact@example.com",
  copyright: "© 2026 บริษัท ตัวอย่าง จำกัด สงวนลิขสิทธิ์",
} as const;

export const phoneHref = `tel:${company.phone.replace(/-/g, "")}`;

export const socialLinks = [
  { label: "Facebook", href: "https://example.com/facebook", icon: "facebook" },
  { label: "LINE", href: "https://example.com/line", icon: "line" },
] as const;

export const legalLinks = [
  { label: "ข้อกำหนดและเงื่อนไข", href: "/terms-and-conditions/" },
  { label: "นโยบายความเป็นส่วนตัว", href: "/privacy/information" },
  { label: "การจัดส่ง", href: "/delivery/" },
] as const;
