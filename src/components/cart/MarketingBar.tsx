type MarketingBarProps = {
  total: number;
  threshold: number;
  reached: boolean;
  formatAmount: (n: number) => string;
};

export function MarketingBar({
  total,
  threshold,
  reached,
  formatAmount,
}: MarketingBarProps) {
  if (reached) {
    return (
      <div
        role="status"
        className="mt-[15px] rounded-[10px] bg-page px-[15px] py-[10px] text-center text-[13.5px] leading-[1.4]"
      >
        🎉 ยินดีด้วย! คุณได้รับสิทธิ์แลกซื้อในคำสั่งซื้อนี้
      </div>
    );
  }

  const progressPercent =
    threshold > 0
      ? Math.min(100, Math.max(0, (total / threshold) * 100))
      : 0;

  return (
    <div
      role="status"
      className="mt-[15px] rounded-[10px] bg-page px-[20px] pt-[20px] pb-[15px]"
    >
      <div className="relative h-[5px] rounded-full bg-slate-edge">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-sky"
          style={{ width: `${progressPercent}%`, minWidth: 30 }}
        >
          <div className="absolute right-0 top-1/2 flex h-[26px] w-[26px] -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full bg-white">
            <svg
              className="h-[14px] w-[14px] text-sky"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 12v9H4v-9" />
              <path d="M2 7h20v5H2z" />
              <path d="M12 22V7" />
              <path d="M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7Z" />
              <path d="M12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7Z" />
            </svg>
          </div>
        </div>
      </div>

      <p className="mt-[15px] text-[14px] leading-[1.4]">
        ซื้ออีก{" "}
        <strong className="font-semibold text-sky">
          {formatAmount(threshold - total)}
        </strong>{" "}
        เพื่อรับสิทธิ์แลกซื้อสุดพิเศษ!
      </p>
    </div>
  );
}

export default MarketingBar;
