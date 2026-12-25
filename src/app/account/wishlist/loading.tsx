import { Bar, SkeletonShell } from "../skeleton";

export default function Loading() {
  return (
    <SkeletonShell>
      <div className="-mx-[7.5px] grid grid-cols-2 gap-y-[30px] pb-[90px] md:grid-cols-3 lg:-mx-[15px] lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="min-w-0 px-[7.5px] lg:px-[15px]">
            <div aria-hidden="true" className="aspect-square bg-border animate-pulse motion-reduce:animate-none" />
            <Bar className="mx-auto mt-[10px] h-4 w-3/4" />
            <Bar className="mx-auto mt-[10px] h-4 w-1/3" />
          </div>
        ))}
      </div>
    </SkeletonShell>
  );
}
