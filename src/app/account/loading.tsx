export default function Loading() {
  const bar = "rounded bg-border animate-pulse motion-reduce:animate-none";
  return (
    <div data-nav-skeleton aria-busy="true">
      <p role="status" className="sr-only">
        กำลังโหลด
      </p>
      <div aria-hidden="true" className="h-40 lg:h-0" />
      <div aria-hidden="true" className="absolute inset-6 overflow-hidden lg:inset-8">
        <div className={`h-6 w-48 ${bar}`} />
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <div className="rounded-[16px] border border-border p-7">
            <div className={`h-5 w-40 ${bar}`} />
            <div className="border-b border-border mt-4" />
            <div className={`h-4 w-3/4 mt-3 ${bar}`} />
            <div className={`h-4 w-2/3 mt-3 ${bar}`} />
            <div className={`h-4 w-1/2 mt-3 ${bar}`} />
            <div className={`h-4 w-3/5 mt-3 ${bar}`} />
          </div>
          <div className="rounded-[16px] border border-border p-7">
            <div className={`h-5 w-40 ${bar}`} />
            <div className="border-b border-border mt-4" />
            <div className={`h-4 w-3/4 mt-3 ${bar}`} />
            <div className={`h-4 w-2/3 mt-3 ${bar}`} />
            <div className={`h-4 w-1/2 mt-3 ${bar}`} />
            <div className={`h-4 w-3/5 mt-3 ${bar}`} />
          </div>
        </div>
      </div>
    </div>
  );
}
