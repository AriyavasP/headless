export type MenuItem = { label: string; href: string };

// Mirrors the live 1577shop.co.th main menu. The blog still lives on the live WordPress site.
export const menuItems: MenuItem[] = [
  { label: "หน้าแรก", href: "/" },
  { label: "สินค้าทั้งหมด", href: "/products/" },
  { label: "ผลิตภัณฑ์บำรุงผิว", href: "/product-category/skincare/" },
  { label: "ผลิตภัณฑ์เพื่อสุขภาพ", href: "/product-category/product-health/" },
  { label: "ผลิตภัณฑ์อาหารเสริม", href: "/product-category/healthy/" },
  { label: "บทความ / รีวิวผลิตภัณฑ์", href: "https://www.1577shop.co.th/blogs" },
];
