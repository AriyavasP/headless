const skeleton = "bg-border animate-pulse motion-reduce:animate-none";
const loadingMessage = "กำลังโหลดหน้าชำระเงิน";

export default function CheckoutLoading() {
  return (
    <div className="container-page py-8 lg:py-10" aria-busy="true" data-nav-skeleton>
      <p role="status" className="sr-only">
        {loadingMessage}
      </p>

      <div aria-hidden="true">
        <div className={`h-8 w-48 rounded ${skeleton}`} />

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          <section className="rounded-media border border-border bg-white p-4 lg:p-6">
            <div className="space-y-4">
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <div key={index} className={`h-[50px] rounded-[4px] ${skeleton}`} />
              ))}
            </div>

            <div className="mt-6 space-y-3">
              {[0, 1, 2].map((index) => (
                <div key={index} className={`h-[50px] rounded-[4px] ${skeleton}`} />
              ))}
            </div>
          </section>

          <aside>
            <section className="rounded-[20px] border border-border bg-white p-4">
              <div className={`h-5 w-28 rounded ${skeleton}`} />
              <div className="mt-4 space-y-3">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="flex justify-between gap-3">
                    <div className={`h-4 w-24 rounded ${skeleton}`} />
                    <div className={`h-4 w-16 rounded ${skeleton}`} />
                  </div>
                ))}
                <div className="flex justify-between gap-3 border-t border-border pt-3">
                  <div className={`h-5 w-20 rounded ${skeleton}`} />
                  <div className={`h-5 w-24 rounded ${skeleton}`} />
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
