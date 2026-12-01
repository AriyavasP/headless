export type MenuItem = { label: string; href: string };

export const menuItems: MenuItem[] = [
  { label: "หน้าแรก", href: "/" },
  { label: "สินค้าทั้งหมด", href: "/products/" },
  { label: "บำรุงผิว", href: "/product-category/skincare/" },
  { label: "เพื่อสุขภาพ", href: "/product-category/product-health/" },
  { label: "อาหารเสริม", href: "/product-category/healthy/" },
];
