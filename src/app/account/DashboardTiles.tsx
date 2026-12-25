const iconPaths = {
  bag: "M6 8h12l1 12H5zM9 8V6a3 3 0 0 1 6 0v2",
  heart: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z",
  gift: "M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-3 0-4-3-2-3.5S12 7 12 7zM12 7c3 0 4-3 2-3.5S12 7 12 7z",
  pin: "M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
} as const;

type DashboardTile = {
  href: string;
  label: string;
  icon: "bag" | "heart" | "gift" | "pin";
  count?: string;
};

export default function DashboardTiles({ tiles }: { tiles: DashboardTile[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4 lg:gap-4">
      {tiles.map((tile) => (
        <li key={tile.href}>
          <a
            href={tile.href}
            className="flex h-full min-h-[104px] flex-col justify-between gap-3 rounded-[16px] p-4 bg-page text-navy hover:bg-sky-soft"
          >
            <span className="flex items-start justify-between gap-2">
              <span className="flex size-10 items-center justify-center rounded-[12px] bg-navy text-white">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="size-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={iconPaths[tile.icon]} />
                </svg>
              </span>
              {tile.count && (
                <span className="font-head text-[24px] font-semibold leading-none text-navy">{tile.count}</span>
              )}
            </span>
            <span className="flex items-center justify-between gap-1 font-head text-[16px] font-semibold leading-tight sm:text-[17px]">
              <span className="min-w-0">{tile.label}</span>
              <span aria-hidden="true">›</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
