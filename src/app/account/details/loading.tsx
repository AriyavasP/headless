import { Bar, SkeletonShell } from "../skeleton";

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
        <fieldset className="flex flex-col gap-5 rounded-[4px] border border-border px-4 pt-2 pb-5 sm:px-7 sm:pb-7">
          <legend className="px-2">
            <Bar className="h-4 w-24" />
          </legend>
          <Field />
          <Field />
          <Field />
        </fieldset>
        <Field />
        <div aria-hidden="true" className="h-[50px] w-40 rounded-pill bg-border animate-pulse motion-reduce:animate-none" />
      </div>
    </SkeletonShell>
  );
}
