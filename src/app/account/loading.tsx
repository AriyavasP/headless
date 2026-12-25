import { Bar, SkeletonShell } from "./skeleton";

export default function Loading() {
  return (
    <SkeletonShell>
      <div className="flex flex-col gap-6">
        <div>
          <Bar className="h-6 w-56" />
          <Bar className="mt-2 h-4 w-72" />
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4 lg:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="min-h-[104px] rounded-[16px] bg-page p-4 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div aria-hidden="true" className="size-10 rounded-[12px] bg-border animate-pulse motion-reduce:animate-none" />
                <Bar className="h-6 w-8" />
              </div>
              <Bar className="h-4 w-24" />
            </li>
          ))}
        </ul>
        <section className="rounded-[16px] border border-border p-4 sm:p-6">
          <Bar className="h-5 w-40" />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i}>
                <Bar className="h-4 w-24" />
                <Bar className="mt-1 h-5 w-32" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </SkeletonShell>
  );
}
