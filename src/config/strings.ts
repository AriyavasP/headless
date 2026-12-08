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
  footerInfiniteHeading: "1577 Infinite",
  footerCertifiedHeading: "ผ่านการรับรองโดย",
  homeTitle: "1577shop | ผลิตภัณฑ์เพื่อสุขภาพและความงาม",
  homeH1: "1577shop",
  heroShop: "ช้อปเลย",
  viewAll: "ดูทั้งหมด",
  viewAllProducts: "ดูสินค้าทั้งหมด",
  bestSellers: "สินค้าขายดี",
  shopByCategory: "เลือกช้อปผ่านหมวดหมู่",
  categoryEyebrow: "ผลิตภัณฑ์",
  bestSellersText: "สินค้าแบรนด์ดังขายดีที่สุดของ 1577shop",
  shopByCategoryText: "หมวดหมู่สินค้าของ 1577shop",
  faqHeading: "คำถามที่พบบ่อย",
  whyHeading: "ทำไมต้องซื้อกับเรา ?",
  contactHeading: "ติดต่อเรา",
  homeSectionError: "โหลดสินค้าส่วนนี้ไม่สำเร็จ",
  carouselPrevious: "ก่อนหน้า",
  carouselNext: "ถัดไป",
  sectionLoading: "กำลังโหลด",
} as const;

export function resultsLine(shown: number, total: number): string {
  return `แสดง ${shown.toLocaleString("en-US")} จาก ${total.toLocaleString("en-US")} รายการ`;
}

export function pageLabel(n: number): string {
  return `หน้า ${n}`;
}

export function thumbnailLabel(n: number, total: number): string {
  return `ภาพที่ ${n} จาก ${total}`;
}

export function carouselPreviousLabel(title: string): string {
  return `${strings.carouselPrevious} ${title}`;
}

export function carouselNextLabel(title: string): string {
  return `${strings.carouselNext} ${title}`;
}

export function carouselCounter(n: number, total: number): string {
  return `${n} จาก ${total}`;
}

export const addToCartLabel = (name: string) => `หยิบใส่ตะกร้า ${name}`;
export const addToWishlistLabel = (name: string) => `เพิ่ม ${name} ในรายการโปรด`;

export const cartStrings = {
  title: "ตะกร้าสินค้า",
  loading: "กำลังโหลดตะกร้าสินค้า",
  itemsHeading: "รายการสินค้า",
  unitPrice: "ราคาต่อชิ้น",
  lineTotal: "รวม",
  decreaseQuantity: "ลดจำนวน",
  increaseQuantity: "เพิ่มจำนวน",
  removeItem: "ลบสินค้า",
  remove: "ลบ",
  quantityUpdated: "อัปเดตจำนวนสินค้าแล้ว",
  itemRemoved: "ลบสินค้าออกจากตะกร้าแล้ว",
  couponHeading: "โค้ดส่วนลด",
  couponLabel: "โค้ดส่วนลด",
  couponPlaceholder: "กรอกโค้ดส่วนลด",
  applyCoupon: "ใช้โค้ด",
  appliedCoupons: "โค้ดส่วนลดที่ใช้แล้ว",
  removeCoupon: "ลบโค้ด",
  couponApplied: "ใช้โค้ดส่วนลดแล้ว",
  couponRemoved: "นำโค้ดส่วนลดออกแล้ว",
  couponEmpty: "กรุณากรอกโค้ดส่วนลด",
  couponInvalid: "โค้ดส่วนลดไม่ถูกต้อง",
  totalsHeading: "สรุปคำสั่งซื้อ",
  subtotal: "ยอดรวมสินค้า",
  discount: "ส่วนลด",
  total: "ยอดรวมทั้งหมด",
  checkout: "ดำเนินการสั่งซื้อ",
  cartChanged: "ตะกร้าสินค้ามีการเปลี่ยนแปลง กรุณาตรวจสอบรายการอีกครั้ง",
  cartExpired: "ตะกร้าสินค้าหมดอายุ กรุณาเพิ่มสินค้าอีกครั้ง",
  notEnoughStock: "สินค้าในสต็อกไม่เพียงพอ",
  genericError: "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง",
  networkError: "เชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง",
  addFailed: "ไม่สำเร็จ",
  addingShort: "กำลังเพิ่ม...",
  addedShort: "เพิ่มแล้ว",
  added: "เพิ่มลงตะกร้าแล้ว",
  viewCart: "ดูตะกร้าสินค้า",
  itemUnit: "ชิ้น",
  emptyTitle: "ตะกร้าสินค้ายังว่างอยู่",
  emptyMessage: "ยังไม่มีสินค้าในตะกร้า เลือกซื้อสินค้าที่ถูกใจได้เลย",
  emptyCta: "เลือกซื้อสินค้า",
  errorTitle: "โหลดตะกร้าไม่สำเร็จ",
  errorMessage: "ระบบโหลดตะกร้าสินค้าไม่ได้ในตอนนี้ ลองอีกครั้งได้เลย",
} as const;
export const authStrings = {
  loginTitle: "เข้าสู่ระบบ",
  accountTitle: "บัญชีของฉัน",
  accountSignIn: "เข้าสู่ระบบ",
  accountSignedIn: "บัญชีของฉัน",
  logout: "ออกจากระบบ",
  greetingPrefix: "สวัสดี",
  errorCancelled: "การเข้าสู่ระบบถูกยกเลิก",
  errorInvalidState: "สถานะการเข้าสู่ระบบไม่ถูกต้อง",
  errorPasswordRequired: "บัญชีนี้ต้องใช้รหัสผ่าน",
  errorEmailRequired: "จำเป็นต้องใช้อีเมล",
  errorFailed: "เข้าสู่ระบบไม่สำเร็จ",
  errorUnavailable: "ไม่สามารถเข้าสู่ระบบได้ในขณะนี้",
  noProviders: "ยังไม่มีผู้ให้บริการเข้าสู่ระบบ",
  providerGoogle: "เข้าสู่ระบบด้วย Google",
  providerLine: "เข้าสู่ระบบด้วย LINE",
  providerFacebook: "เข้าสู่ระบบด้วย Facebook",
  providerMock: "เข้าสู่ระบบด้วยบัญชีทดสอบ",
} as const;
export const linkStrings = {
  title: "เชื่อมต่อบัญชี",
  heading: "เชื่อมต่อบัญชี",
  explanation: "อีเมลนี้มีบัญชีอยู่แล้ว กรุณากรอกรหัสผ่านเพื่อเชื่อมต่อบัญชีนี้เพียงครั้งเดียว",
  passwordLabel: "รหัสผ่าน",
  submit: "เชื่อมต่อบัญชี",
  cancel: "ยกเลิกและกลับไปเข้าสู่ระบบ",
  errorBadPassword: "รหัสผ่านไม่ถูกต้อง กรุณาเริ่มเข้าสู่ระบบใหม่",
  errorInvalidRequest: "คำขอไม่ถูกต้อง กรุณาลองอีกครั้ง",
  errorUnavailable: "ระบบไม่พร้อมใช้งานในขณะนี้ กรุณาลองอีกครั้งภายหลัง",
};
export const emailAuthStrings = {
  emailLabel: "อีเมล",
  passwordLabel: "รหัสผ่าน",
  signInButton: "เข้าสู่ระบบ",
  signUpButton: "สมัครสมาชิก",
  registerTitle: "สมัครสมาชิก",
  registerLink: "สมัครสมาชิก",
  loginLink: "เข้าสู่ระบบ",
  forgotPasswordLink: "ลืมรหัสผ่าน",
  orContinueWith: "หรือดำเนินการต่อด้วย",
  passwordRequirement: "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร",
  errorInvalidCredentials: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
  errorRegisterFailed: "สมัครสมาชิกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
  errorInvalidRequest: "คำขอไม่ถูกต้อง กรุณาตรวจสอบข้อมูลและลองใหม่",
  errorTooManyAttempts: "พยายามทำรายการบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
  errorUnavailable: "ระบบไม่พร้อมใช้งาน กรุณาลองใหม่อีกครั้ง",
  errorFailed: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
} as const;
