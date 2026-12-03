export type HomeImage = { file: string; alt: string; width: number; height: number };
export type HeroCard = { label: string; image: HomeImage; href: string };
export type Banner = { image: HomeImage; href: string };
export type CategoryTile = { label: string; image: HomeImage; href: string };
export type CategorySectionConfig = { slug: string; title: string; href: string };
export type Faq = { question: string; answer: string };
export type Usp = { title: string; text: string };

export const BEST_SELLER_COUNT = 10;
export const CATEGORY_SECTION_COUNT = 8;

export const heroCards: HeroCard[] = [
  { label: "โปรโมชั่นแนะนำ 1", image: { file: "hero-1.webp", alt: "โปรโมชั่นแนะนำ 1", width: 1080, height: 1080 }, href: "/products/" },
  { label: "โปรโมชั่นแนะนำ 2", image: { file: "hero-2.webp", alt: "โปรโมชั่นแนะนำ 2", width: 1080, height: 1080 }, href: "/products/" },
  { label: "โปรโมชั่นแนะนำ 3", image: { file: "hero-3.webp", alt: "โปรโมชั่นแนะนำ 3", width: 1040, height: 1040 }, href: "/products/" },
];

export const banners: Banner[] = [
  { image: { file: "hero-1.webp", alt: "แบนเนอร์โปรโมชั่น 1577shop 1", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "hero-2.webp", alt: "แบนเนอร์โปรโมชั่น 1577shop 2", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "banner-1.webp", alt: "แบนเนอร์โปรโมชั่น 1577shop 3", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "banner-3.webp", alt: "แบนเนอร์โปรโมชั่น 1577shop 4", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "banner-4.webp", alt: "แบนเนอร์โปรโมชั่น 1577shop 5", width: 1080, height: 1080 }, href: "/products/" },
  { image: { file: "hero-3.webp", alt: "แบนเนอร์โปรโมชั่น 1577shop 6", width: 1040, height: 1040 }, href: "/products/" },
  { image: { file: "banner-5.webp", alt: "แบนเนอร์โปรโมชั่น 1577shop 7", width: 1254, height: 1254 }, href: "/products/" },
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
      "ลูกค้าสามารถเลือกวิธีการชำระเงินที่สะดวก ไม่ว่าจะเป็น ชำระเงินหน้าบ้าน (ชำระเงินปลายทาง) , การโอนเงินผ่านธนาคาร หรือตู้ ATM , ชำระเงินด้วยบัตรเครดิต, ผ่อนชำระได้สูงสุด 10 เดือน",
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
  { title: "ส่งฟรีทั่วไทยทั่วประเทศ", text: "ส่งฟรีทุกคำสั่งซื้อ ไม่มีค่าจัดส่ง" },
  { title: "ปลอดภัยทุกขั้นตอน", text: "สินค้าสะอาดจนถึงมือคุณ" },
  { title: "ของแท้ 100%", text: "มั่นใจได้สินค้าคุณภาพ" },
];
