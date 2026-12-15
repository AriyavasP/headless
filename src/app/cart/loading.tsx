import { cartStrings } from "@/config/strings";

const skeleton = "bg-border animate-pulse motion-reduce:animate-none";

export default function CartLoading() {
  return (
    <div className="container-page py-8 lg:py-10" aria-busy="true" data-nav-skeleton>
      <p role="status" className="sr-only">
        {cartStrings.loading}
      </p>

      <h1 className="text-title font-semibold text-navy">{cartStrings.title}</h1>

      <div aria-hidden="true" className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <section className="rounded-media border border-border bg-white p-4 lg:p-6">
          <div className="divide-y divide-border">
            {[0, 1, 2].map((index) => (
              <div key={index} className="py-4 first:pt-0 last:pb-0">
                <div className="flex gap-3">
                  <div className={`h-20 w-20 shrink-0 rounded-media lg:h-24 lg:w-24 ${skeleton}`} />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className={`h-4 w-3/4 rounded ${skeleton}`} />
                        <div className={`h-4 w-1/2 rounded ${skeleton}`} />
                        <div className={`h-3 w-24 rounded ${skeleton}`} />
                      </div>
                      <div className={`h-4 w-12 rounded ${skeleton}`} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className={`min-h-11 min-w-11 rounded-pill lg:min-h-6 lg:min-w-6 ${skeleton}`} />
                        <div className={`h-6 w-8 rounded ${skeleton}`} />
                        <div className={`min-h-11 min-w-11 rounded-pill lg:min-h-6 lg:min-w-6 ${skeleton}`} />
                      </div>
                      <div className={`h-5 w-20 rounded ${skeleton}`} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <aside className="space-y-6">
          <section className="rounded-media border border-border bg-white p-4 lg:p-6">
            <div className={`h-5 w-28 rounded ${skeleton}`} />
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <div className={`min-h-11 w-full rounded-pill sm:flex-1 ${skeleton}`} />
              <div className={`min-h-11 w-full rounded-pill sm:w-24 ${skeleton}`} />
            </div>
          </section>

          <section className="rounded-media border border-border bg-white p-4 lg:p-6">
            <div className={`h-5 w-28 rounded ${skeleton}`} />

            <div className="mt-3 space-y-2">
              <div className="flex justify-between gap-3">
                <div className={`h-4 w-20 rounded ${skeleton}`} />
                <div className={`h-4 w-16 rounded ${skeleton}`} />
              </div>
              <div className="flex justify-between gap-3">
                <div className={`h-4 w-20 rounded ${skeleton}`} />
                <div className={`h-4 w-16 rounded ${skeleton}`} />
              </div>
              <div className="flex justify-between gap-3 border-t border-border pt-2">
                <div className={`h-5 w-20 rounded ${skeleton}`} />
                <div className={`h-5 w-24 rounded ${skeleton}`} />
              </div>
            </div>

            <div className={`mt-4 min-h-[50px] w-full rounded-pill ${skeleton}`} />
          </section>
        </aside>
      </div>
    </div>
  );
}
