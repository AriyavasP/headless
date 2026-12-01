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
} as const;

export function countLine(n: number): string {
  return `${n.toLocaleString("en-US")} รายการ`;
}

export function pageLabel(n: number): string {
  return `หน้า ${n}`;
}
