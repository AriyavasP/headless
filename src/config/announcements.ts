export type BarMessage = { text: string; link?: { label: string; href: string } };

export const announcements: BarMessage[] = [
  { text: "สมัครสมาชิกใหม่รับทันทีคูปอง ฿150" },
  { text: "ลูกค้าเก่ารับคูปอง ฿300" },
  { text: "11.11 Sale เริ่มแล้วลดสูงสุดถึง 75%", link: { label: "คลิกที่นี่", href: "/products/" } },
];

// ref data-swiper: speed 400, spaceBetween 15, autoplay default delay
export const BAR = { delayMs: 3000, speedMs: 400, gap: 15 } as const;
