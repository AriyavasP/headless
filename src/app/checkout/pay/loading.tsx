const skeleton = "bg-border animate-pulse motion-reduce:animate-none";
const loadingMessage = "กำลังโหลดข้อมูลคำสั่งซื้อ";

export default function CheckoutPayLoading() {
  return (
    <div className="max-w-[960px] mx-auto px-4 pb-[80px]" aria-busy="true" data-nav-skeleton>
      <p role="status" className="sr-only">
        {loadingMessage}
      </p>

      <div aria-hidden="true">
        <div className={`mt-[88px] mb-[64px] h-[36px] w-[260px] mx-auto rounded ${skeleton}`} />

        <section className="rounded-[10px] border border-border bg-white px-6 py-8">
          <div className="flex flex-col items-center">
            <div className={`h-14 w-14 rounded-full ${skeleton}`} />
            <div className={`mt-4 h-6 w-56 max-w-full rounded ${skeleton}`} />
            <div className={`mt-3 h-4 w-72 max-w-full rounded ${skeleton}`} />
            <div className={`mt-2 h-4 w-56 max-w-full rounded ${skeleton}`} />
          </div>
        </section>

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="rounded-[10px] border border-border bg-white px-[18px] py-4">
              <div className={`h-4 w-20 rounded ${skeleton}`} />
              <div className={`mt-2 h-4 w-12 rounded ${skeleton}`} />
            </div>
          ))}
        </div>

        <div className={`w-[306px] h-[434px] mx-auto mt-7 rounded-[10px] ${skeleton}`} />
      </div>
    </div>
  );
}
