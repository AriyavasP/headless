import { Bar, SkeletonShell } from "../skeleton";

export default function Loading() {
  return (
    <SkeletonShell>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] bg-page px-4 py-3 sm:px-6 sm:py-4">
        <Bar className="h-4 w-64" />
        <Bar className="h-4 w-24" />
      </div>
      <ul className="mt-5 flex flex-col gap-3 sm:hidden">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="rounded-[12px] border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <Bar className="h-4 w-28" />
              <Bar className="h-4 w-14" />
            </div>
            <Bar className="mt-2 h-4 w-24" />
            <Bar className="mt-2 h-4 w-48" />
            <Bar className="mt-3 h-4 w-20" />
          </li>
        ))}
      </ul>
      <div className="mt-6 hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[560px] text-left text-[16px] text-body">
          <thead>
            <tr className="font-head text-[18px] text-navy">
              {Array.from({ length: 5 }).map((_, i) => (
                <th key={i} className="px-1 py-3">
                  <Bar className="h-5 w-20" />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="border-t border-border">
                {Array.from({ length: 5 }).map((_, j) => (
                  <td key={j} className="px-1 py-4">
                    <Bar className="h-4 w-full" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SkeletonShell>
  );
}
