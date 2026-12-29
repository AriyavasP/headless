"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { addToCart, loadDrawerCart, loadRedeemProducts, type DrawerCoupon } from "@/app/cart/actions";
import { CloseIcon } from "@/components/icons";
import { cartStrings } from "@/config/strings";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { formatMoney } from "@/lib/money";
import type { Cart, CartItem } from "@/lib/woocommerce/cart-types";
import { setCartCount } from "./cartCountStore";
import { getCoupons } from "./couponCache";
import { totalWithoutRedeem } from "./optimistic";
import { lineFlags, nextGift, redeemCards, redeemProgress } from "./promo";
import { getRedeemConfig, subscribeRedeemConfig, warmRedeemConfig } from "./redeemConfig";
import { useCartEditor } from "./useCartEditor";
import {
  closeDrawer,
  getDrawerState,
  getServerDrawerState,
  setDrawerCart,
  setDrawerCoupons,
  setDrawerError,
  setDrawerRedeem,
  setDrawerLoading,
  subscribeDrawer,
} from "./cartDrawerStore";
import { cartErrorMessage } from "./messages";
import { MarketingBar } from "./MarketingBar";
import { RedeemLossDialog } from "./RedeemLossDialog";
import { RedeemProducts } from "./RedeemProducts";

const PLACEHOLDER = "/mock/placeholder.svg";
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function Skeleton() {
  return (
    <ul aria-hidden="true" data-testid="drawer-skeleton" className="flex flex-col gap-5 px-5 py-4">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex animate-pulse gap-4">
          <span className="h-[100px] w-[100px] shrink-0 rounded-[8px] bg-border" />
          <span className="flex flex-1 flex-col gap-3 pt-2">
            <span className="h-4 w-11/12 rounded bg-border" />
            <span className="h-4 w-2/3 rounded bg-border" />
            <span className="h-4 w-1/3 rounded bg-border" />
          </span>
        </li>
      ))}
    </ul>
  );
}

function TrashIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}

/** The sad basket on the live empty cart: the shop's own 70x78 SVG paths, filled with the icon grey token. */
function EmptyBasketIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 70 78" width="70" height="78" fill="currentColor" className="text-icon-grey">
      <path fillRule="evenodd" clipRule="evenodd" d="m2.357 32.177.732 3.764a1.13 1.13 0 1 1-2.216.433L.14 32.609c-.891-4.581 2.577-8.87 7.23-8.87H62.63c4.597 0 8.053 4.194 7.254 8.738l-6.933 39.386C62.329 75.406 59.278 78 55.698 78H15.73c-3.438 0-6.41-2.398-7.179-5.767l-1.08-4.735a1.129 1.129 0 1 1 2.201-.504l1.08 4.735c.538 2.355 2.607 4.01 4.978 4.01h39.968c2.468 0 4.594-1.79 5.03-4.268l6.933-39.386C68.22 28.899 65.798 26 62.63 26H7.37c-3.206 0-5.638 2.965-5.013 6.177Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M32.633 2.802a1.805 1.805 0 0 0-.489-2.496 1.786 1.786 0 0 0-2.485.49L11.027 28.684a1.805 1.805 0 0 0 .489 2.497A1.786 1.786 0 0 0 14 30.689L32.633 2.802ZM56.038 30.501a1.786 1.786 0 0 0 2.447-.657c.495-.86.203-1.96-.654-2.458L35.096 14.172a1.786 1.786 0 0 0-2.447.656c-.495.86-.203 1.96.654 2.459L56.038 30.5Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M35.012 53.02c-.298.07-.663.362-.897.674-.514.683-1.412.76-2.008.17-.595-.588-.662-1.62-.148-2.303.477-.635 1.358-1.48 2.488-1.742a2.917 2.917 0 0 1 1.943.207c.67.319 1.247.882 1.727 1.643.46.731.319 1.752-.318 2.281-.637.53-1.527.366-1.988-.365-.237-.375-.42-.498-.51-.54a.412.412 0 0 0-.29-.025Z" />
      <path fillRule="evenodd" clipRule="evenodd" d="M25.402 47.478a1.695 1.695 0 1 0-.002-3.389 1.695 1.695 0 0 0 .003 3.39ZM44.596 47.478c.936 0 1.693-.759 1.693-1.695a1.694 1.694 0 1 0-3.387 0c0 .936.758 1.695 1.694 1.695Z" />
    </svg>
  );
}

function Spinner() {
  return <span aria-hidden="true" className="inline-block size-4 animate-spin rounded-full border-2 border-border border-t-navy" />;
}

const MAX_QUANTITY = 9999;

function ItemRow({ item, busy, onRemove, onQuantity }: { item: CartItem; busy: boolean; onRemove: (key: string) => void; onQuantity: (key: string, quantity: number) => void }) {
  const name = decodeHtmlEntities(item.name);
  const { isGift, locked } = lineFlags(item);
  return (
    <li aria-busy={busy} className={`flex gap-[14px] border-b border-dashed border-border py-5 transition-opacity last:border-b-0 ${busy ? "opacity-50" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.image?.src ?? PLACEHOLDER} alt={item.image?.alt || name} width={90} height={90} loading="lazy" className="size-[90px] shrink-0 object-contain" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={`/product/${item.slug}/`} onClick={closeDrawer} className="text-[15px] leading-[1.4] font-medium text-navy">
          {name}
        </Link>
        <p className="mt-[5px] flex flex-wrap items-baseline gap-x-[5px] text-[15px]">
          <span className={isGift ? "font-semibold text-navy" : "font-semibold text-sale"}>{formatMoney(isGift ? item.lineTotal : item.price)}</span>
          {!isGift && item.regularPrice.amount > item.price.amount && (
            <del className="text-muted">{formatMoney(item.regularPrice)}</del>
          )}
        </p>
        {isGift && (
          <p className="mt-1 text-[15px] leading-[1.4] text-navy">
            {cartStrings.drawerQuantity} {item.quantity}
          </p>
        )}
        {!isGift && (
          <div className="mt-auto flex items-center justify-between pt-2">
            {locked ? (
              <p className="text-[15px] leading-[1.4] text-navy">
                {cartStrings.drawerQuantity} {item.quantity}
              </p>
            ) : (
              <div className="inline-flex h-10 items-center rounded-pill border border-border">
                <button
                  type="button"
                  onClick={() => onQuantity(item.key, item.quantity - 1)}
                  disabled={busy || item.quantity <= 1}
                  aria-label={`${cartStrings.decreaseQuantity} ${name}`}
                  className="flex size-10 items-center justify-center text-[18px] text-navy disabled:opacity-40"
                >
                  −
                </button>
                <span aria-live="polite" className="min-w-8 text-center text-[15px] font-semibold text-navy">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => onQuantity(item.key, item.quantity + 1)}
                  disabled={busy || item.quantity >= MAX_QUANTITY}
                  aria-label={`${cartStrings.increaseQuantity} ${name}`}
                  className="flex size-10 items-center justify-center text-[18px] text-navy disabled:opacity-40"
                >
                  +
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => onRemove(item.key)}
              disabled={busy}
              aria-label={`${cartStrings.removeItem} ${name}`}
              className="flex size-10 items-center justify-center text-navy"
            >
              {busy ? <Spinner /> : <TrashIcon />}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

function CouponStrip({ coupons, cart, pending, onApply, onRemove }: { coupons: DrawerCoupon[]; cart: Cart | null; pending: string | null; onApply: (code: string) => void; onRemove: (code: string) => void }) {
  const used = new Set((cart?.coupons ?? []).map((c) => c.code.toLowerCase()));
  // as the theme: one card fills the row, several show the next one peeking in
  const basis = coupons.length === 1 ? "calc(100% - 12px)" : "calc(76.92308% - 9.23077px)";
  return (
    <section aria-label={cartStrings.drawerCoupons}>
      <ul className="mb-3 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {coupons.map((c) => {
          const isUsed = used.has(c.code.toLowerCase());
          // a coupon whose minimum spend is not reached stays visible but greyed out
          const locked = !isUsed && c.minSpendAmount * 100 > (cart?.totals.items.amount ?? 0);
          const card = isUsed ? "border-applied bg-page" : locked ? "border-slate-line bg-page opacity-65 grayscale" : "border-slate-line bg-white";
          const badge = isUsed ? "bg-applied-soft text-applied-ink" : locked ? "bg-slate-line text-slate" : "bg-slate-bg text-navy";
          const text = locked ? "text-slate-soft" : "text-slate";
          return (
            <li
              key={c.id}
              style={{ flexBasis: basis }}
              className={`flex shrink-0 grow-0 snap-start items-center justify-between gap-3 rounded-[8px] border px-3.5 py-3 ${card}`}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex rounded-[4px] px-[7px] py-0.5 text-[14px] leading-[1.4] font-bold whitespace-nowrap ${badge}`}>ลด {c.value}</span>
                  <span className={`truncate text-[14px] leading-[1.3] font-semibold ${locked ? "text-slate-soft" : "text-navy"}`}>{c.name}</span>
                </p>
                <p className={`text-[11px] leading-[1.3] ${text}`}>
                  {c.minSpend === "ขั้นต่ำ ฿0.00" || c.minSpend === "ขั้นต่ำ ฿0" ? cartStrings.drawerCouponNoMin : c.minSpend}
                  {c.expiry ? ` · ${c.expiry}` : ""}
                </p>
              </div>
              <button
                type="button"
                disabled={locked || pending !== null}
                onClick={() => (isUsed ? onRemove(c.code) : onApply(c.code))}
                aria-label={`${isUsed ? cartStrings.removeCoupon : cartStrings.drawerUseCoupon} ${c.name}`}
                className={`inline-flex shrink-0 items-center justify-center rounded-[6px] border px-3.5 py-1.5 text-[12px] leading-[1.4] font-semibold disabled:opacity-50 ${isUsed ? "border-slate-edge bg-white text-slate-ink" : "border-navy bg-navy text-white"}`}
              >
                {pending === c.code ? <Spinner /> : isUsed ? cartStrings.drawerCouponRemove : cartStrings.drawerUseCoupon}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function CartDrawer() {
  const { open, status, cart, coupons, redeem, fetch: mustFetch, preview, adding } = useSyncExternalStore(subscribeDrawer, getDrawerState, getServerDrawerState);
  const { minBaht } = useSyncExternalStore(subscribeRedeemConfig, getRedeemConfig, getRedeemConfig);
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const editorBusy = useRef<() => boolean>(() => false);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setDrawerLoading();
    try {
      const data = await loadDrawerCart();
      if (data.error) {
        if (!quiet) setDrawerError();
      } else if (!editorBusy.current()) {
        // an answer that left before the shopper's latest edits must not overwrite them
        setDrawerCart(data.cart);
        setCartCount(data.cart?.itemsCount ?? 0);
      }
    } catch {
      if (!quiet) setDrawerError();
    }
  }, []);

  // opening without a cart (the header icon) loads it; the coupon strip loads once per page view
  useEffect(() => {
    if (!open) return;
    // a cart shown before appears at once; it is refreshed quietly behind it
    if (mustFetch) void refresh(status === "ready");
    if (coupons === null) void getCoupons().then(setDrawerCoupons, () => setDrawerCoupons([]));
    void warmRedeemConfig().catch(() => undefined);
    if (redeem === null) void loadRedeemProducts().then(setDrawerRedeem, () => setDrawerRedeem([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // focus, Escape, a Tab loop and no page scroll while open
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement;
    closeButton.current?.focus();
    setMessage(null);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeDrawer();
      if (e.key !== "Tab" || !panel.current) return;
      const nodes = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (nodes.length === 0) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      if (opener.current instanceof HTMLElement) opener.current.focus();
    };
  }, [open]);

  const editor = useCartEditor({
    getCart: () => getDrawerState().cart,
    setCart: setDrawerCart,
    notify: (n) => setMessage(n?.kind === "alert" ? n.message : null),
    onCount: setCartCount,
  });

  editorBusy.current = () => editor.busy() || getDrawerState().adding;

  const [addingId, setAddingId] = useState<number | null>(null);
  async function addRedeem(id: number) {
    if (addingId !== null) return;
    setAddingId(id);
    setMessage(null);
    try {
      const result = await addToCart(id, 1);
      if (result.ok) {
        setDrawerCart(result.cart);
        setCartCount(result.cart.itemsCount);
      } else setMessage(cartErrorMessage(result.code));
    } catch {
      setMessage(cartStrings.networkError);
    } finally {
      setAddingId(null);
    }
  }

  const items = cart?.items ?? [];
  // as live: "ส่วนลดสินค้า" is everything saved against regular prices (sale prices and free gifts) before the coupon,
  // and the coupon has its own row
  const regularTotal = items.reduce((sum, i) => sum + i.regularPrice.amount * i.quantity, 0);
  const couponDiscount = cart?.totals.discount.amount ?? 0;
  const saved = cart ? Math.max(regularTotal - (cart.totals.total.amount + couponDiscount), 0) : 0;
  // the threshold counts the cart without its redeem products, so taking something out can lose the offer
  const redeemTotal = cart ? totalWithoutRedeem(cart, (redeem ?? []).map((p) => p.id)) : 0;
  const reached = redeemTotal >= minBaht * 100;
  const progress = redeemProgress(cart, { total: redeemTotal, threshold: minBaht * 100 });
  const cards = redeemCards(redeem ?? [], cart);
  const giftMissing = nextGift(cart);
  const showRedeem = cart?.promotions
    ? cards.some((card) => !card.blocked || card.inCart)
    : reached && redeem !== null && redeem.length > 0;

  return (
    <div data-open={open} className="group/drawer">
      <RedeemLossDialog open={open && editor.redeemLoss.open} onConfirm={editor.redeemLoss.confirm} onCancel={editor.redeemLoss.cancel} />
      <div
        aria-hidden="true"
        onClick={closeDrawer}
        className="fixed inset-0 z-[60] bg-black/50 opacity-0 transition-opacity duration-300 motion-reduce:transition-none group-data-[open=false]/drawer:pointer-events-none group-data-[open=true]/drawer:opacity-100"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={cartStrings.title}
        inert={!open}
        className="fixed top-0 right-0 z-[61] flex h-dvh w-full max-w-[480px] translate-x-full flex-col bg-white font-cart border-l border-border transition-transform duration-[600ms] ease-[cubic-bezier(0.7,0,0.2,1)] motion-reduce:transition-none group-data-[open=true]/drawer:translate-x-0"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-[30px] py-[15px]">
          <h2 className="font-head text-[18px] font-semibold text-navy">{cartStrings.title}</h2>
          <button ref={closeButton} type="button" onClick={closeDrawer} aria-label={cartStrings.drawerClose} className="-my-3 -mr-3 flex size-11 items-center justify-center text-navy">
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {status === "loading" && (preview ? (
            <>
              <ul className="flex flex-col gap-5 px-5 py-4">
                <li aria-hidden="true" className="flex gap-[14px] border-b border-dashed border-border py-5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview.image ?? PLACEHOLDER} alt="" width={100} height={100} loading="lazy" className="h-[100px] w-[100px] shrink-0 rounded-[8px] object-contain" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-[15px] leading-[1.4] font-medium text-navy">{preview.name}</p>
                    <p className="mt-[5px] flex flex-wrap items-baseline gap-x-[5px] text-[15px]">
                      <span className="font-semibold text-sale">{preview.price}</span>
                    </p>
                    <p className="mt-1 text-[13px] text-muted">{cartStrings.drawerUpdating}</p>
                  </div>
                </li>
                <li className="flex animate-pulse gap-4">
                  <span className="h-[100px] w-[100px] shrink-0 rounded-[8px] bg-border" />
                  <span className="flex flex-1 flex-col gap-3 pt-2">
                    <span className="h-4 w-11/12 rounded bg-border" />
                    <span className="h-4 w-2/3 rounded bg-border" />
                    <span className="h-4 w-1/3 rounded bg-border" />
                  </span>
                </li>
              </ul>
            </>
          ) : (
            <Skeleton />
          ))}
          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <p className="text-navy">{cartStrings.errorMessage}</p>
              <button type="button" onClick={() => void refresh(false)} className="inline-flex h-11 items-center rounded-pill bg-navy px-6 font-head font-semibold text-white">
                {cartStrings.drawerRetry}
              </button>
            </div>
          )}
          {status === "ready" && (progress !== null || typeof giftMissing === "number") && (
            <div className="sticky top-0 z-10 bg-white px-[30px] pb-1">
              {progress && (
                <MarketingBar
                  total={progress.total}
                  threshold={progress.threshold}
                  reached={progress.reached}
                  formatAmount={(n) => formatMoney({ amount: n, currency: "THB", minorUnit: 2 })}
                />
              )}
              {typeof giftMissing === "number" && (
                <p role="status" className="mt-[8px] text-center text-[13.5px] leading-[1.4] text-navy">
                  {cartStrings.giftMore} <strong className="font-semibold text-sky">{formatMoney({ amount: giftMissing, currency: "THB", minorUnit: 2 })}</strong> {cartStrings.giftMoreSuffix}
                </p>
              )}
            </div>
          )}
          {status === "ready" && items.length === 0 && (
            <div className="flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center">
              <EmptyBasketIcon />
              <p className="mt-[15px] font-head text-[18px] leading-[1.4] font-semibold text-navy">{cartStrings.drawerEmptyTitle}</p>
              <p className="mt-5 text-[15px] leading-[1.5] text-navy">{cartStrings.drawerEmptyText}</p>
              <Link href="/products/" onClick={closeDrawer} className="mt-5 inline-flex h-[50px] w-[245px] max-w-full items-center justify-center rounded-pill bg-navy text-[16px] font-semibold text-white">
                {cartStrings.drawerEmptyCta}
              </Link>
            </div>
          )}
          {status === "ready" && items.length > 0 && (
            <>
              <ul className="px-[30px]">
                {adding && (
                  <li aria-busy="true" className="flex gap-[14px] border-b border-dashed border-border py-5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview?.image ?? PLACEHOLDER} alt="" width={90} height={90} className="size-[90px] shrink-0 object-contain" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="text-[15px] leading-[1.4] font-medium text-navy">{preview?.name}</p>
                      <p className="mt-[5px] flex items-center gap-2 text-[13px] text-muted">
                        <Spinner /> {cartStrings.drawerUpdating}
                      </p>
                    </div>
                  </li>
                )}
                {items.map((item) => (
                  <ItemRow key={item.key} item={item} busy={editor.removing.has(item.key)} onRemove={editor.remove} onQuantity={editor.setQuantity} />
                ))}
              </ul>
              {showRedeem && (
                <div className="px-[30px] pb-5">
                  <RedeemProducts products={cards} addingId={addingId} onAdd={(id) => void addRedeem(id)} />
                </div>
              )}
            </>
          )}
        </div>

        {status === "ready" && items.length > 0 && (
          <div className="shrink-0 bg-page pt-3">
            {message && (
              <p role="alert" className="px-4 pb-2 text-[14px] text-sale">
                {message}
              </p>
            )}
            {coupons && coupons.length > 0 && <CouponStrip coupons={coupons} cart={cart} pending={editor.couponBusy} onApply={(c) => void editor.applyCoupon(c)} onRemove={editor.removeCoupon} />}
            <dl className="mx-0 border-y border-dashed border-border px-[15px] py-2.5 text-[14px] leading-[20px]">
              {saved > 0 && cart && (
                <div className="flex justify-between font-semibold text-success">
                  <dt className="font-head">{cartStrings.drawerDiscount}</dt>
                  <dd>-{formatMoney({ ...cart.totals.total, amount: saved })}</dd>
                </div>
              )}
              {couponDiscount > 0 && cart && (
                <div className="mt-1 flex justify-between font-semibold text-success">
                  <dt className="font-head">{cartStrings.drawerCouponDiscount}</dt>
                  <dd>-{formatMoney(cart.totals.discount)}</dd>
                </div>
              )}
              <div className="mt-2 flex justify-between text-[16px] leading-[26px] font-semibold text-navy">
                <dt className="font-head">{cartStrings.drawerNetTotal}</dt>
                <dd className="text-total-red" aria-busy={editor.syncing || adding}>
                  {editor.syncing || adding ? <Spinner /> : cart && formatMoney(cart.totals.total)}
                </dd>
              </div>
            </dl>
            <div className="px-5 pt-3 pb-5">
              <Link
                href="/checkout/"
                onClick={(e) => {
                  if (editor.syncing || adding) e.preventDefault();
                  else closeDrawer();
                }}
                aria-disabled={editor.syncing || adding}
                className={`flex h-[50px] items-center justify-center rounded-pill bg-navy text-[16px] font-semibold text-white transition-opacity ${editor.syncing || adding ? "pointer-events-none opacity-60" : ""}`}
              >
                {cartStrings.drawerPay}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
