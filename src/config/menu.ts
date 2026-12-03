export type MenuItem = { label: string; href: string };

export const menuItems: MenuItem[] = [
  { label: "หน้าแรก", href: "/" },
  { label: "สินค้าทั้งหมด", href: "/products/" },
  { label: "ผลิตภัณฑ์บำรุงผิว", href: "/product-category/skincare/" },
  { label: "ผลิตภัณฑ์เพื่อสุขภาพ", href: "/product-category/product-health/" },
  { label: "ผลิตภัณฑ์อาหารเสริม", href: "/product-category/healthy/" },
  { label: "บทความ / รีวิวผลิตภัณฑ์", href: "/products/" },
];
