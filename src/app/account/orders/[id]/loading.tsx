import { Bar, SkeletonShell } from "../../skeleton";

export default function Loading() {
  return (
    <SkeletonShell>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Bar className="h-7 w-52" />
          <Bar className="h-4 w-32" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-[8px] bg-page px-4 py-3 sm:px-6 sm:py-4">
            <Bar className="h-4 w-48" />
            <Bar className="mt-2 h-4 w-40" />
            <Bar className="mt-2 h-4 w-44" />
          </div>
          <div className="rounded-[8px] bg-page px-4 py-3 sm:px-6 sm:py-4">
            <Bar className="h-4 w-56" />
          </div>
        </div>
        <div aria-hidden="true" className="h-12 w-32 rounded-[8px] bg-border animate-pulse motion-reduce:animate-none" />
        <ul className="flex flex-col divide-y divide-border border-y border-border sm:hidden">
          {Array.from({ length: 3 }).map((_, i) => (
            <li key={i} className="flex items-center gap-3 py-3">
              <div aria-hidden="true" className="h-10 w-10 shrink-0 rounded-[4px] bg-border animate-pulse motion-reduce:animate-none" />
              <div className="min-w-0 flex-1">
                <Bar className="h-4 w-3/4" />
                <Bar className="mt-1 h-3 w-20" />
              </div>
              <Bar className="h-4 w-16 shrink-0" />
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[560px] text-left text-[16px] text-body">
            <thead>
              <tr className="font-head text-[18px] text-navy">
                {Array.from({ length: 3 }).map((_, i) => (
                  <th key={i} className="px-1 py-3">
                    <Bar className="h-5 w-24" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 3 }).map((_, i) => (
                <tr key={i} className="border-t border-border">
                  {Array.from({ length: 3 }).map((_, j) => (
                    <td key={j} className="px-1 py-4">
                      <Bar className="h-4 w-full" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <section key={i} className="rounded-[16px] border border-border p-4 sm:p-7">
              <header className="flex items-center justify-between gap-3 border-b border-border pb-4">
                <Bar className="h-5 w-32" />
              </header>
              <div className="mt-5 flex flex-col gap-1">
                {Array.from({ length: 4 }).map((_, j) => (
                  <Bar key={j} className="h-4 w-full" />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </SkeletonShell>
  );
}
