// Copied from the live footer (2026-12-07).
export const company = {
  name: "บริษัท 1577 อินฟินิท จำกัด",
  address: "เลขที่ 111 ถนนประเสริฐมนูกิจ แขวงคลองกุ่ม เขตบึงกุ่ม กรุงเทพมหานคร 10240",
  mapLabel: "คลิกดูบน Google Map",
  mapHref:
    "https://www.google.com/maps?cid=2991437326527786121&g_mp=CiVnb29nbGUubWFwcy5wbGFjZXMudjEuUGxhY2VzLkdldFBsYWNlEAMYASAF&hl=en-US&source=embed",
  phone: "1577",
  phoneLabel: "Contact Center Number 1577",
  email: "info@1577shop.co.th",
  copyright: "สงวนลิขสิทธิ์ 2026",
} as const;

export const phoneHref = `tel:${company.phone.replace(/-/g, "")}`;

// Live order: LINE, Facebook, Instagram, TikTok.
export const socialLinks = [
  { label: "LINE", href: "https://lin.ee/lIky2zN", icon: "line" },
  { label: "Facebook", href: "https://www.facebook.com/1577shop", icon: "facebook" },
  { label: "Instagram", href: "https://www.instagram.com/1577shop_official", icon: "instagram" },
  { label: "TikTok", href: "https://www.tiktok.com/@1577shop", icon: "tiktok" },
] as const;

export const certifications = [
  { label: "สำนักงานคณะกรรมการคุ้มครองผู้บริโภค (สคบ.)", href: "https://ocpbdirect.ocpb.go.th/detail/61010400001", image: "/footer/OCPB.webp", width: 37, height: 36 },
  { label: "DBD Registered", href: "https://dbdregistered.dbd.go.th/api/public/trustmarkinfo/187820", image: "/footer/bns_registered.webp", width: 37, height: 16 },
] as const;

export const paymentsImage = { src: "/footer/payments.webp", width: 305, height: 20 } as const;

// The live site lists these under "บริการลูกค้า"; the paths are the live ones.
export const serviceLinks = [
  { label: "ติดต่อเรา", href: "/contact" },
  { label: "วิธีการสั่งซื้อ", href: "/howtobuy" },
  { label: "การจัดส่งสินค้า", href: "/delivery" },
  { label: "คำถามที่พบบ่อย", href: "/faq" },
  { label: "บริการหลังการขาย", href: "/customerservice" },
  { label: "ช่องทางการชำระเงิน", href: "/payment" },
  { label: "เงื่อนไขการซื้อสินค้า", href: "/howtobuy#corbuy" },
  { label: "เงื่อนไขการรับประกันสินค้า", href: "/warranty" },
  { label: "ข้อกำหนดและเงื่อนไข", href: "/terms-and-conditions" },
  { label: "ประกาศคุ้มครองข้อมูลส่วนบุคคล", href: "/privacy/information" },
  { label: "ประกาศนโยบายคุกกี้", href: "/privacy/cookies-policy" },
  { label: "นโยบายการยกเลิกสั่งซื้อและคืนสินค้า", href: "/refund" },
] as const;

// "#" as on the live site: these three pages do not exist there either.
export const infiniteLinks = [
  { label: "เกี่ยวกับเรา", href: "#" },
  { label: "ช่วยเหลือสังคม", href: "#" },
  { label: "ร่วมงานกับเรา", href: "#" },
] as const;

export const newsletter = {
  text: "ติดตามข้อมูลอัปเดตเกี่ยวกับโปรโมชั่นและข้อเสนอต่างๆ",
  placeholder: "พิมพ์อีเมลที่นี่...",
  emailLabel: "อีเมล",
  submit: "ลงทะเบียน",
  agreePrefix: "***เมื่อป้อนอีเมล คุณยอมรับข้อตกลงนี้",
  and: "และ",
  terms: { label: "ข้อกำหนดและเงื่อนไข", href: "/terms-and-conditions" },
  privacy: { label: "ประกาศคุ้มครองข้อมูลส่วนบุคคล", href: "/privacy/information" },
} as const;
