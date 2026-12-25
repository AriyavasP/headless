import { Bar, SkeletonShell } from "../skeleton";

export default function Loading() {
  return (
    <SkeletonShell>
      <div className="grid gap-6 xl:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <section key={i} className="rounded-[16px] border border-border p-4 sm:p-7">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
              <Bar className="h-5 w-32" />
              <div aria-hidden="true" className="h-8 w-24 rounded-pill bg-border animate-pulse motion-reduce:animate-none" />
            </header>
            <div className="mt-5 flex flex-col gap-1">
              {Array.from({ length: 7 }).map((_, j) => (
                <Bar key={j} className="h-4 w-full" />
              ))}
            </div>
          </section>
        ))}
      </div>
    </SkeletonShell>
  );
}
