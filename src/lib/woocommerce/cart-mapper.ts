import type { Cart, CartCoupon, CartGiftTier, CartItem, CartPromotions, CartRedeemOffer, CartShippingPackage, CartShippingRate } from "./cart-types";
import { mediaUrl } from "./media-url";
import { MappingError, type Money } from "./types";

type Fields = Record<string, unknown>;

const MINOR_UNITS = /^\d+$/;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(subject: string, path: string): never {
  throw new MappingError(`${subject}: ${path}`);
}

function requireFields(value: unknown, subject: string, path: string): Fields {
  if (!isFields(value)) fail(subject, path);
  return value;
}

function requireList(value: unknown, subject: string, path: string): unknown[] {
  if (!Array.isArray(value)) fail(subject, path);
  return value;
}

function requireId(value: unknown, subject: string, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) fail(subject, path);
  return value;
}

function requirePositiveInt(value: unknown, subject: string, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) fail(subject, path);
  return value;
}

function requireNonNegativeInt(value: unknown, subject: string, path: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) fail(subject, path);
  return value;
}

function requireString(value: unknown, subject: string, path: string): string {
  if (typeof value !== "string") fail(subject, path);
  return value;
}

function requireText(value: unknown, subject: string, path: string): string {
  if (typeof value !== "string" || value === "") fail(subject, path);
  return value;
}

function requireBoolean(value: unknown, subject: string, path: string): boolean {
  if (typeof value !== "boolean") fail(subject, path);
  return value;
}

function requireAudience(value: unknown, subject: string, path: string): CartGiftTier["audience"] {
  if (value !== "all" && value !== "member" && value !== "guest") fail(subject, path);
  return value;
}

function toMoney(value: unknown, currency: string, minorUnit: number, subject: string, path: string): Money {
  if (typeof value !== "string" || !MINOR_UNITS.test(value)) fail(subject, path);
  const amount = parseInt(value, 10);
  if (!Number.isSafeInteger(amount)) fail(subject, path);
  return { amount, currency, minorUnit };
}

function toReaMoney(value: unknown, currency: string, minorUnit: number, subject: string, path: string): Money {
  return { amount: requireNonNegativeInt(value, subject, path), currency, minorUnit };
}

function requireMoneyConfig(fields: Fields, subject: string, prefix: string): { currency: string; minorUnit: number } {
  return {
    currency: requireText(fields.currency_code, subject, `${prefix}currency_code`),
    minorUnit: requireNonNegativeInt(fields.currency_minor_unit, subject, `${prefix}currency_minor_unit`),
  };
}

function slugFromPermalink(permalink: string, subject: string, path: string): string {
  const url = (() => {
    try {
      // Woo sends an absolute URL, the mock a path; only the path is used.
      return new URL(permalink, "http://relative.invalid");
    } catch {
      return fail(subject, path);
    }
  })();

  const segments = url.pathname.split("/").filter((segment) => segment !== "");
  const last = segments[segments.length - 1];
  if (last === undefined) fail(subject, path);
  return last;
}

function toCartItem(value: unknown, index: number): CartItem {
  const subject = "cart";
  const prefix = `items[${index}]`;
  const item = requireFields(value, subject, prefix);

  const key = requireText(item.key, subject, `${prefix}.key`);
  const id = requireId(item.id, subject, `${prefix}.id`);
  const quantity = requirePositiveInt(item.quantity, subject, `${prefix}.quantity`);
  const name = requireText(item.name, subject, `${prefix}.name`);
  const permalink = requireText(item.permalink, subject, `${prefix}.permalink`);
  const slug = slugFromPermalink(permalink, subject, `${prefix}.permalink`);

  const images = requireList(item.images, subject, `${prefix}.images`);
  const firstImage = images[0];
  let image: CartItem["image"] = null;
  if (firstImage !== undefined) {
    const imagePrefix = `${prefix}.images[0]`;
    const imageFields = requireFields(firstImage, subject, imagePrefix);
    image = {
      src: mediaUrl(requireText(imageFields.src, subject, `${imagePrefix}.src`)),
      alt: requireString(imageFields.alt, subject, `${imagePrefix}.alt`),
    };
  }

  const prices = requireFields(item.prices, subject, `${prefix}.prices`);
  const priceConfig = requireMoneyConfig(prices, subject, `${prefix}.prices.`);
  const price = toMoney(prices.price, priceConfig.currency, priceConfig.minorUnit, subject, `${prefix}.prices.price`);

  const regularPrice =
    prices.regular_price === undefined
      ? price
      : toMoney(prices.regular_price, priceConfig.currency, priceConfig.minorUnit, subject, `${prefix}.prices.regular_price`);

  const totals = requireFields(item.totals, subject, `${prefix}.totals`);
  const totalsConfig = requireMoneyConfig(totals, subject, `${prefix}.totals.`);
  const lineTotal = toMoney(
    totals.line_total,
    totalsConfig.currency,
    totalsConfig.minorUnit,
    subject,
    `${prefix}.totals.line_total`,
  );
  const lineSubtotal =
    totals.line_subtotal === undefined
      ? undefined
      : toMoney(
          totals.line_subtotal,
          totalsConfig.currency,
          totalsConfig.minorUnit,
          subject,
          `${prefix}.totals.line_subtotal`,
        );
  const quantityEditable =
    isFields(item.quantity_limits) && typeof item.quantity_limits.editable === "boolean"
      ? item.quantity_limits.editable
      : undefined;

  return {
    key,
    id,
    quantity,
    name,
    slug,
    image,
    price,
    regularPrice,
    lineTotal,
    ...(lineSubtotal === undefined ? {} : { lineSubtotal }),
    ...(quantityEditable === undefined ? {} : { quantityEditable }),
  };
}

function toCoupon(value: unknown, index: number): CartCoupon {
  const subject = "cart";
  const prefix = `coupons[${index}]`;
  const coupon = requireFields(value, subject, prefix);
  const code = requireText(coupon.code, subject, `${prefix}.code`);
  const totals = requireFields(coupon.totals, subject, `${prefix}.totals`);
  const config = requireMoneyConfig(totals, subject, `${prefix}.totals.`);
  const discount = toMoney(
    totals.total_discount,
    config.currency,
    config.minorUnit,
    subject,
    `${prefix}.totals.total_discount`,
  );
  return { code, discount };
}

function toShippingRate(value: unknown, packageIndex: number, rateIndex: number): CartShippingRate {
  const subject = "cart";
  const prefix = `shipping_rates[${packageIndex}].shipping_rates[${rateIndex}]`;
  const rate = requireFields(value, subject, prefix);
  const config = requireMoneyConfig(rate, subject, `${prefix}.`);

  return {
    rateId: requireText(rate.rate_id, subject, `${prefix}.rate_id`),
    name: requireString(rate.name, subject, `${prefix}.name`),
    price: toMoney(rate.price, config.currency, config.minorUnit, subject, `${prefix}.price`),
    selected: requireBoolean(rate.selected, subject, `${prefix}.selected`),
  };
}

function toShippingPackage(value: unknown, index: number): CartShippingPackage {
  const subject = "cart";
  const prefix = `shipping_rates[${index}]`;
  const shippingPackage = requireFields(value, subject, prefix);
  const rateValues =
    shippingPackage.shipping_rates === undefined
      ? []
      : requireList(shippingPackage.shipping_rates, subject, `${prefix}.shipping_rates`);

  return {
    packageId: requireNonNegativeInt(shippingPackage.package_id, subject, `${prefix}.package_id`),
    rates: rateValues.map((rate, rateIndex) => toShippingRate(rate, index, rateIndex)),
  };
}

function toCartRedeemOffer(value: unknown, index: number, currency: string, minorUnit: number): CartRedeemOffer {
  const subject = "cart";
  const prefix = `extensions.rea.redeem[${index}]`;
  const offer = requireFields(value, subject, prefix);
  const needs = requireList(offer.needs, subject, `${prefix}.needs`).map((need, needIndex) =>
    requireString(need, subject, `${prefix}.needs[${needIndex}]`),
  );
  const groups = requireList(offer.groups, subject, `${prefix}.groups`).map((group, groupIndex) => {
    const groupPrefix = `${prefix}.groups[${groupIndex}]`;
    return requireList(group, subject, groupPrefix).map((key, keyIndex) =>
      requireString(key, subject, `${groupPrefix}[${keyIndex}]`),
    );
  });
  return {
    id: requireId(offer.id, subject, `${prefix}.id`),
    dealPrice: toReaMoney(offer.dealPrice, currency, minorUnit, subject, `${prefix}.dealPrice`),
    required: toReaMoney(offer.required, currency, minorUnit, subject, `${prefix}.required`),
    eligible: requireBoolean(offer.eligible, subject, `${prefix}.eligible`),
    inCart: requireBoolean(offer.inCart, subject, `${prefix}.inCart`),
    needs,
    groups,
  };
}

function toCartGiftTier(value: unknown, index: number, currency: string, minorUnit: number): CartGiftTier {
  const subject = "cart";
  const prefix = `extensions.rea.gifts[${index}]`;
  const gift = requireFields(value, subject, prefix);
  return {
    threshold: toReaMoney(gift.threshold, currency, minorUnit, subject, `${prefix}.threshold`),
    subtotal: toReaMoney(gift.subtotal, currency, minorUnit, subject, `${prefix}.subtotal`),
    reached: requireBoolean(gift.reached, subject, `${prefix}.reached`),
    audience: requireAudience(gift.audience, subject, `${prefix}.audience`),
    productIds: requireList(gift.productIds, subject, `${prefix}.productIds`).map((id, idIndex) =>
      requireId(id, subject, `${prefix}.productIds[${idIndex}]`),
    ),
    names: requireList(gift.names, subject, `${prefix}.names`).map((name, nameIndex) =>
      requireString(name, subject, `${prefix}.names[${nameIndex}]`),
    ),
  };
}

function mapPromotions(value: unknown, currency: string, minorUnit: number): CartPromotions | null {
  try {
    const subject = "cart";
    const rea = requireFields(value, subject, "extensions.rea");
    const member = typeof rea.member === "boolean" ? rea.member : undefined;
    return {
      otherSubtotal: toReaMoney(rea.otherSubtotal, currency, minorUnit, subject, "extensions.rea.otherSubtotal"),
      redeem: requireList(rea.redeem, subject, "extensions.rea.redeem").map((offer, index) =>
        toCartRedeemOffer(offer, index, currency, minorUnit),
      ),
      gifts: requireList(rea.gifts, subject, "extensions.rea.gifts").map((gift, index) =>
        toCartGiftTier(gift, index, currency, minorUnit),
      ),
      ...(member === undefined ? {} : { member }),
    };
  } catch {
    return null;
  }
}

export function mapCart(raw: unknown): Cart {
  const subject = "cart";
  const fields = requireFields(raw, subject, "response");

  const items = requireList(fields.items, subject, "items").map((value, index) => toCartItem(value, index));
  const coupons = requireList(fields.coupons, subject, "coupons").map((value, index) => toCoupon(value, index));
  const itemsCount = requireNonNegativeInt(fields.items_count, subject, "items_count");
  const needsShipping =
    fields.needs_shipping === undefined
      ? false
      : requireBoolean(fields.needs_shipping, subject, "needs_shipping");
  const shippingPackageValues =
    fields.shipping_rates === undefined
      ? []
      : requireList(fields.shipping_rates, subject, "shipping_rates");
  const shippingPackages = shippingPackageValues.map((value, index) => toShippingPackage(value, index));

  const totals = requireFields(fields.totals, subject, "totals");
  const totalsConfig = requireMoneyConfig(totals, subject, "totals.");
  const shipping =
    totals.total_shipping === undefined || totals.total_shipping === null
      ? null
      : toMoney(
          totals.total_shipping,
          totalsConfig.currency,
          totalsConfig.minorUnit,
          subject,
          "totals.total_shipping",
        );

  const extensions = fields.extensions;
  let promotions: CartPromotions | null | undefined = undefined;
  if (isFields(extensions) && "rea" in extensions) {
    promotions = mapPromotions(extensions.rea, totalsConfig.currency, totalsConfig.minorUnit);
  }

  return {
    items,
    coupons,
    itemsCount,
    needsShipping,
    shippingPackages,
    totals: {
      items: toMoney(totals.total_items, totalsConfig.currency, totalsConfig.minorUnit, subject, "totals.total_items"),
      discount: toMoney(
        totals.total_discount,
        totalsConfig.currency,
        totalsConfig.minorUnit,
        subject,
        "totals.total_discount",
      ),
      total: toMoney(totals.total_price, totalsConfig.currency, totalsConfig.minorUnit, subject, "totals.total_price"),
      shipping,
    },
    ...(promotions === undefined ? {} : { promotions }),
  };
}
