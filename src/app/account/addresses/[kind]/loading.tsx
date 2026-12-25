import { Bar, SkeletonShell } from "../../skeleton";

function Field() {
  return (
    <div>
      <Bar className="mb-2 h-4 w-24" />
      <div aria-hidden="true" className="h-[50px] w-full rounded-pill bg-border animate-pulse motion-reduce:animate-none" />
    </div>
  );
}

export default function Loading() {
  return (
    <SkeletonShell>
      <div className="flex flex-col gap-5">
        <div className="grid gap-5 md:grid-cols-2">
          <Field />
          <Field />
        </div>
        <Field />
        <Field />
        <Field />
        <Field />
        <Field />
        <Field />
        <Field />
        <div aria-hidden="true" className="h-[50px] w-40 rounded-pill bg-border animate-pulse motion-reduce:animate-none" />
      </div>
      <Bar className="mt-5 h-4 w-28" />
    </SkeletonShell>
  );
}
