export type HomeImage = { file: string; alt: string; width: number; height: number };
export type HeroSlide = { label: string; image: HomeImage; href: string };
export type Coupon = { title: string; subtitle: string; value: string; minSpend: string; expiry: string; expiresOn: string };
export type BrandSection = { slug: string; title: string; banner: HomeImage; href: string };
export type Article = { title: string; excerpt: string; href: string; image: HomeImage };
export type CategoryTile = { label: string; image: HomeImage; href: string };
export type CategorySectionConfig = { slug: string; title: string; href: string };
export type Faq = { question: string; answer: string };
export type Usp = { title: string; text: string; icon: "truck" | "medkit" | "badge" };

export const BEST_SELLER_COUNT = 10;
export const CATEGORY_SECTION_COUNT = 8;

// The live home hero: one looping carousel of seven brand banners, in the live order.
export const heroSlides: HeroSlide[] = [
  { label: "Trylagina 15X", image: { file: "hero-1.webp", alt: "Trylagina 15X", width: 1080, height: 1080 }, href: "/products/" },
  { label: "Trylagina Hya", image: { file: "hero-2.webp", alt: "Trylagina Hya", width: 1080, height: 1080 }, href: "/products/" },
  { label: "Trylagina Bright", image: { file: "banner-1.webp", alt: "Trylagina Bright", width: 1080, height: 1080 }, href: "/products/" },
  { label: "Minus20", image: { file: "banner-3.webp", alt: "Minus20", width: 1080, height: 1080 }, href: "/products/" },
  { label: "Promys", image: { file: "banner-4.webp", alt: "Promys", width: 1080, height: 1080 }, href: "/products/" },
  { label: "Collakenko", image: { file: "hero-3.webp", alt: "Collakenko", width: 1040, height: 1040 }, href: "/products/" },
  { label: "Laura", image: { file: "banner-5.webp", alt: "Laura", width: 1254, height: 1254 }, href: "/products/" },
];

export const categoryTiles: CategoryTile[] = [
  { label: "ผลิตภัณฑ์บำรุงผิว", image: { file: "tile-skincare.webp", alt: "ผลิตภัณฑ์บำรุงผิว", width: 1080, height: 1080 }, href: "/product-category/skincare/" },
  { label: "ผลิตภัณฑ์เพื่อสุขภาพ", image: { file: "tile-product-health.webp", alt: "ผลิตภัณฑ์เพื่อสุขภาพ", width: 1080, height: 1080 }, href: "/product-category/product-health/" },
  { label: "ผลิตภัณฑ์อาหารเสริม", image: { file: "tile-healthy.webp", alt: "ผลิตภัณฑ์อาหารเสริม", width: 1080, height: 1080 }, href: "/product-category/healthy/" },
];

export const categorySections: CategorySectionConfig[] = [
  { slug: "skincare", title: "สินค้าบำรุงผิว", href: "/product-category/skincare/" },
  { slug: "product-health", title: "สินค้าเพื่อสุขภาพ", href: "/product-category/product-health/" },
  { slug: "healthy", title: "สินค้าอาหารเสริม", href: "/product-category/healthy/" },
];

// Copied from the live home page (2026-12-02) as plain text; the "click here" links are dropped with their lead-in clause.
export const faqs: Faq[] = [
  {
    question: "สามารถชำระเงินปลายทางได้หรือไม่ ?",
    answer:
      "สามารถชำระเงินปลายทางได้ทั่วประเทศไทย โดยที่สินค้าจะส่งตรงถึงหน้าบ้าน และชำระเงิน(สด) กับเจ้าหน้าที่ ที่นำสินค้าไปส่งให้ หากต้องการชำระด้วยบัตรเครดิตที่หน้าบ้าน สามารถทำได้เฉพาะกรุงเทพฯ และต้องแจ้งให้เราทราบล่วงหน้า",
  },
  {
    question: "ช่องทางการชำระเงินมีอะไรบ้าง ?",
    answer:
      "ลูกค้าสามารถเลือกวิธีการชำระเงินที่สะดวก ไม่ว่าจะเป็น ชำระเงินหน้าบ้าน (ชำระเงินปลายทาง) หรือการโอนเงินผ่านธนาคาร หรือตู้ ATM",
  },
  {
    question: "อยู่ต่างประเทศจัดส่งหรือไม่ ?",
    answer:
      "เรามีบริการจัดส่งไปยังต่างประเทศ โดยคิดค่าใช้จ่ายในการขนส่งสินค้าตามจริง ลูกค้าต้องแจ้งสินค้าที่ต้องการ และที่อยู่ที่ชัดเจน เพื่อที่เราจะคำนวนค่าใช้จ่ายทั้งหมดให้อีกครั้ง",
  },
  {
    question: "ระยะเวลาในการจัดส่งใช้เวลากี่วัน ?",
    answer:
      "กรุงเทพฯ และ ปริมณฑล (นนทบุรี / สมุทรปราการ / ปทุมธานี) ใช้เวลาในการจัดส่ง 1-2 วัน ต่างจังหวัดใช้เวลาในการจัดส่ง 3-5 วัน และต่างประเทศใช้เวลาในการจัดส่ง 7-15 วัน",
  },
];

export const usps: Usp[] = [
  { title: "ส่งฟรีทั่วประเทศไทย", text: "ส่งฟรีทุกคำสั่งซื้อในประเทศ", icon: "truck" },
  { title: "ปลอดภัยทุกขั้นตอน", text: "สินค้าสะอาดจนถึงมือคุณ", icon: "medkit" },
  { title: "ของแท้ 100%", text: "มั่นใจได้สินค้าคุณภาพ", icon: "badge" },
];

// Copied from the live home page (2026-12-07). The "collect" buttons there open the account page of the live shop;
// this storefront has no accounts yet, so they send the visitor to that same page.
export const COUPON_COLLECT_URL = "https://www.1577shop.co.th/my-account?state=get_coupon";

export const couponSection = {
  title: "เก็บโค้ดส่วนลดที่นี่",
  subtitle: "รับสิทธิพิเศษมากมายที่เตรียมไว้ให้คุณ เลือกเก็บคูปองที่ตรงกับไลฟ์สไตล์การช้อปปิ้งของคุณได้เลย",
  tab: "คูปองส่วนลด",
  collect: "เก็บ",
};

export const coupons: Coupon[] = [
  { title: "คูปองลูกค้าเก่า", subtitle: "ใช้กับสินค้าทั้งหมด", value: "฿300", minSpend: "ขั้นต่ำ ฿2,500", expiry: "ใช้ได้ถึง 31 ธ.ค. 26", expiresOn: "2026-12-31" },
  { title: "คูปองลูกค้าใหม่", subtitle: "ใช้กับสินค้าทั้งหมด", value: "฿150", minSpend: "ขั้นต่ำ ฿2,500", expiry: "ใช้ได้ถึง 31 ธ.ค. 26", expiresOn: "2026-12-31" },
  { title: "คูปอง 1577shop", subtitle: "ใช้กับสินค้าทั้งหมด", value: "฿99", minSpend: "ขั้นต่ำ ฿0", expiry: "ใช้ได้ถึง 31 ธ.ค. 26", expiresOn: "2026-12-31" },
];

export const salesTile = {
  eyebrow: "อย่าพลาดโอกาสนี้...",
  title: "1577 Sales",
  text: "ลดสูงสุดถึง 75% ทุกรายการสินค้า ด่วน!",
  href: "/products/",
};

export const PROMO_COUNT = 12;
export const promoSections = [
  { slug: "skincare", label: "สินค้าโปรโมชั่นบำรุงผิว" },
  { slug: "healthy", label: "สินค้าโปรโมชั่นอาหารเสริม" },
] as const;

// The live home page lists one banner plus a product carousel per brand, in this order (title, banner and count as live).
export const BRAND_SECTION_COUNT = 10;
const brandBanner = (slug: string, alt: string): HomeImage => ({ file: `brand-${slug}.webp`, alt, width: 2560, height: 850 });
export const brandSections: BrandSection[] = [
  { slug: "trylagina", title: "สินค้า Trylagina", banner: brandBanner("trylagina", "แบนเนอร์ Trylagina"), href: "/products/" },
  { slug: "minus20", title: "สินค้า Minus 20", banner: brandBanner("minus20", "แบนเนอร์ Minus 20"), href: "/products/" },
  { slug: "trylagina-hya", title: "สินค้า Trylagina Hya", banner: brandBanner("hya", "แบนเนอร์ Trylagina Hya"), href: "/products/" },
  { slug: "trylagina-bright", title: "สินค้า Trylagina Bright", banner: brandBanner("bright", "แบนเนอร์ Trylagina Bright"), href: "/products/" },
  { slug: "collakenko", title: "สินค้า Collakenko", banner: brandBanner("collakenko", "แบนเนอร์ Collakenko"), href: "/products/" },
  { slug: "laura", title: "สินค้า L'aura", banner: brandBanner("laura", "แบนเนอร์ L'aura"), href: "/products/" },
];

// The six articles of the live home page carousel (titles, excerpts and photos as live, newest first).
// The blog still lives on the live WordPress site, so each card links there.
export const articlesSection = {
  title: "บทความล่าสุด",
  subtitle: "บทความดีๆจากผู้เชี่ยวชาญเรื่องผิวและสุขภาพ",
};
export const articles: Article[] = [
  { title: "เผยผิวอ่อนเยาว์ ไร้ริ้วรอยกับ Trylagina 12X Age-Defying Collagen Serum", excerpt: "Trylagina 12X Age-Defyin…", href: "https://www.1577shop.co.th/blogs/trylagina-12x-age-defying-collagen-serum", image: { file: "article-1.jpg", alt: "เผยผิวอ่อนเยาว์ ไร้ริ้วรอยกับ Trylagina 12X Age-Defying Collagen Serum", width: 1024, height: 579 } },
  { title: "นวดหน้า เลือกใช้ครีมแบบไหนดี?", excerpt: "การนวดหน้า เป็นหนึ่งในวิ…", href: "https://www.1577shop.co.th/blogs/facial-massage", image: { file: "article-2.jpg", alt: "นวดหน้า เลือกใช้ครีมแบบไหนดี?", width: 1024, height: 1024 } },
  { title: "กระทะที่ดีต้อง กระทะโคเรียคิง Koreaking รุ่นที่ดีที่สุดใช้ได้ทุกเตา", excerpt: "กระทะ คืออุปกรณ์เครื่องค…", href: "https://www.1577shop.co.th/blogs/koreaking-pan-frying-pan", image: { file: "article-3.jpg", alt: "กระทะที่ดีต้อง กระทะโคเรียคิง Koreaking รุ่นที่ดีที่สุดใช้ได้ทุกเตา", width: 1024, height: 1024 } },
  { title: "วิธีแก้ปัญหาผิวแห้ง ริ้วรอย ในวัย 50 ตามมาดูเคล็ดลับจากอดีตนางเอกที่สวยอมตะ", excerpt: "ปัจจัยหลักที่ทำให้เกิดริ…", href: "https://www.1577shop.co.th/blogs/50-dry-skin", image: { file: "article-4.jpg", alt: "วิธีแก้ปัญหาผิวแห้ง ริ้วรอย ในวัย 50 ตามมาดูเคล็ดลับจากอดีตนางเอกที่สวยอมตะ", width: 600, height: 400 } },
  { title: "คอลลาเจนกับกระดูก เกี่ยวข้องกันยังไง?", excerpt: "ก่อนอื่นเรามาทำความเข้าใ…", href: "https://www.1577shop.co.th/blogs/colagen-and-stingy", image: { file: "article-5.jpg", alt: "คอลลาเจนกับกระดูก เกี่ยวข้องกันยังไง?", width: 1024, height: 1024 } },
  { title: "ไขข้อสงสัย กับอาการปวดเข่า", excerpt: "สวัสดีเพื่อนๆ คลับคอลลาเ…", href: "https://www.1577shop.co.th/blogs/%e0%b9%84%e0%b8%82%e0%b8%82%e0%b9%89%e0%b8%ad%e0%b8%aa%e0%b8%87%e0%b8%aa%e0%b8%b1%e0%b8%a2-%e0%b8%81%e0%b8%b1%e0%b8%9a%e0%b8%ad%e0%b8%b2%e0%b8%81%e0%b8%b2%e0%b8%a3%e0%b8%9b%e0%b8%a7%e0%b8%94%e0%b9%80", image: { file: "article-6.jpg", alt: "ไขข้อสงสัย กับอาการปวดเข่า", width: 1024, height: 576 } },
];

// The brand names that scroll under the best sellers on the live home page (plain text there, no links).
export const marqueeBrands = ["Trylagina", "Minus 20", "Collakenko", "Trylagina Bright", "Dee Coffee", "Trylagina Hya", "G2X", "Linhzhimin", "Promys", "Theramis"];

/** Coupons still valid on `now`. `expiresOn` is the last valid day (YYYY-MM-DD) in Bangkok time, so it counts until midnight there. */
export function activeCoupons(list: Coupon[], now: Date = new Date()): Coupon[] {
  return list.filter((c) => now.getTime() <= new Date(`${c.expiresOn}T23:59:59.999+07:00`).getTime());
}
