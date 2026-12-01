export const strings = {
  allProducts: "สินค้าทั้งหมด",
  retry: "ลองอีกครั้ง",
  retryPending: "กำลังลองอีกครั้ง…",
  emptyHeading: "เร็วๆ นี้",
  emptyMessage: "หมวดหมู่นี้ยังไม่มีสินค้า เราจะเพิ่มสินค้าเร็วๆ นี้",
  errorHeading: "โหลดสินค้าไม่สำเร็จ",
  errorMessage: "ระบบโหลดรายการสินค้าไม่ได้ในตอนนี้ ลองอีกครั้งได้เลย",
  notFoundHeading: "ไม่พบหน้าที่ต้องการ",
  notFoundMessage: "ลิงก์อาจไม่ถูกต้องหรือหน้านี้ถูกย้ายแล้ว",
  loading: "กำลังโหลดสินค้า",
  skipLink: "ข้ามไปที่เนื้อหาหลัก",
  menuOpen: "เมนู",
  menuClose: "ปิดเมนู",
  barPrevious: "ข้อความก่อนหน้า",
  barNext: "ข้อความถัดไป",
  barClose: "ปิดประกาศ",
  iconSearch: "ค้นหา",
  iconAccount: "บัญชีของฉัน",
  iconWishlist: "รายการโปรด",
  iconCart: "ตะกร้าสินค้า",
  paginationPrevious: "ก่อนหน้า",
  paginationNext: "ถัดไป",
  paginationLabel: "เลือกหน้า",
  priceSale: "ราคาลดเหลือ",
  priceRegular: "ราคาปกติ",
  addToCart: "หยิบใส่ตะกร้า",
  buyNow: "ซื้อเลย",
  outOfStock: "สินค้าหมด",
  breadcrumbLabel: "เส้นทางนำทาง",
  homeCrumb: "หน้าแรก",
  skuLabel: "รหัสสินค้า",
  categoriesLabel: "หมวดหมู่",
  brandLabel: "แบรนด์",
  descriptionHeading: "รายละเอียดสินค้า",
  showMore: "ดูเพิ่มเติม",
  showLess: "ดูน้อยลง",
  galleryLabel: "แกลเลอรีภาพสินค้า",
  galleryPrevious: "ภาพก่อนหน้า",
  galleryNext: "ภาพถัดไป",
  purchaseUnavailable: "ยังสั่งซื้อออนไลน์ไม่ได้ในตอนนี้",
  tableLabel: "ตารางในรายละเอียดสินค้า",
  footerContactHeading: "ช่องทางการติดต่อ",
  footerServiceHeading: "บริการลูกค้า",
  footerFollowHeading: "ติดตามโปรโมชั่นพิเศษ",
} as const;

export function countLine(n: number): string {
  return `${n.toLocaleString("en-US")} รายการ`;
}

export function resultsLine(shown: number, total: number): string {
  return `แสดง ${shown.toLocaleString("en-US")} จาก ${total.toLocaleString("en-US")} รายการ`;
}

export function pageLabel(n: number): string {
  return `หน้า ${n}`;
}

export function thumbnailLabel(n: number, total: number): string {
  return `ภาพที่ ${n} จาก ${total}`;
}
