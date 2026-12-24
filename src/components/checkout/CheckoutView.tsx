"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ThaiAddressSuggest } from "@/components/address/ThaiAddressSuggest";
import type { ThaiAddress } from "@/lib/thai-address";
import { checkPhoneVerification, placeOrder, selectShippingRate, updateShippingAddress } from "@/app/checkout/actions";
import LoginModal from "@/app/login/LoginModal";
import { CheckoutCouponBar } from "@/components/checkout/CheckoutCouponBar";
import {
  FloatingInput,
  type FloatingInputProps,
} from "@/components/checkout/FloatingField";
import { OmiseCardFields } from "@/components/checkout/OmiseCardFields";
import { PhoneOtpDialog } from "@/components/checkout/PhoneOtpDialog";
import { TH_PROVINCES, findProvinceCode } from "@/config/thProvinces";
import { buildBeginCheckoutEvent, pushEvent } from "@/lib/analytics/events";
import { joinFullName, splitFullName } from "@/lib/checkout/full-name";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { formatMoney } from "@/lib/money";
import {
  createCardToken,
  validateCard,
  type CardErrors,
  type CardInput,
} from "@/lib/omise/omise-client";
import type { Cart } from "@/lib/woocommerce/cart-types";
import type { SavedCheckoutAddress } from "@/lib/account/data";
import { DotSpinner } from "@/components/catalogue/DotSpinner";
import { SavedAddressPicker, SavedAddressSummary } from "./SavedAddressPicker";

const checkoutStrings = {
  title: "ชำระเงิน",
  contactSection: "ข้อมูลการติดต่อ",
  loginPrompt: "มีบัญชีแล้ว? เข้าสู่ระบบ",
  emailLabel: "อีเมล (ไม่บังคับ)",
  emailLabelRequired: "อีเมล",
  emailRequired: "กรุณากรอกอีเมล",
  phoneLabel: "โทรศัพท์",
  phoneHint: "ใช้ติดต่อเรื่องจัดส่ง",
  shippingSection: "ที่อยู่จัดส่งสินค้า",
  fullNameLabel: "ชื่อ-นามสกุล",
  addressLabel: "ที่อยู่",
  subdistrictLabel: "แขวง / ตำบล",
  districtLabel: "เขต / อำเภอ",
  provinceLabel: "จังหวัด",
  postcodeLabel: "รหัสไปรษณีย์",
  billingAddressSame: "ที่อยู่ใบเสร็จใช้ที่อยู่เดียวกันกับที่อยู่จัดส่ง",
  shippingMethodSection: "ตัวเลือกการจัดส่ง",
  standardShipping: "จัดส่งฟรี",
  free: "ฟรี",
  paymentMethodSection: "วิธีการชำระเงิน",
  cashOnDelivery: "เก็บเงินปลายทาง",
  cashDescription: "ชำระเงินกับพนักงานจัดส่งเมื่อได้รับสินค้า",
  card: "บัตรเครดิตและบัตรเดบิต",
  promptPay: "จ่ายด้วย PromptPay",
  linePay: "LINE Pay",
  truemoney: "จ่ายด้วยบัญชี TrueMoney Wallet",
  cardDescription: "ชำระด้วยบัตรเครดิตหรือบัตรเดบิตผ่าน Omise",
  promptPayDescription: "สแกน QR พร้อมเพย์เพื่อชำระเงิน",
  linePayDescription: "ชำระผ่านแอป LINE Pay",
  truemoneyDescription:
    "กรอกเบอร์ที่ผูกกับ TrueMoney Wallet แล้วระบบจะพาไปยืนยันด้วยรหัส OTP",
  truemoneyPhoneLabel: "เบอร์ TrueMoney Wallet",
  truemoneyPhoneRequired: "กรอกเบอร์ TrueMoney Wallet 10 หลัก",
  cardDeclined: "ไม่สามารถใช้บัตรนี้ได้ กรุณาตรวจสอบข้อมูลบัตร",
  paymentConnectionError: "เชื่อมต่อระบบชำระเงินไม่ได้ กรุณาลองใหม่อีกครั้ง",
  notesRequest: "คำขอเพิ่มเติมสำหรับการสั่งซื้อ (เช่น ขอใบกำกับภาษีเต็มรูปแบบ)",
  notesLabel: "หมายเหตุถึงร้าน",
  notesPlaceholder: "ข้อความถึงร้าน (ไม่บังคับ)",
  termsError: "กรุณายอมรับข้อกำหนดและเงื่อนไข",
  marketingOptIn:
    "ยินดีให้ใช้ในการรับสิทธิพิเศษ ข่าวสาร และประชาสัมพันธ์เพื่อสิทธิประโยชน์ต่างๆ (ตัวเลือกเพิ่มเติม)",
  summaryHeading: "สรุปคำสั่งซื้อ",
  itemsTotal: "ยอดรวม",
  discount: "ส่วนลด",
  shipping: "ค่าจัดส่ง",
  shippingCalculating: "กำลังคำนวณค่าจัดส่ง...",
  shippingUnavailable: "ไม่มีตัวเลือกการจัดส่งสำหรับที่อยู่นี้",
  shippingRequired: "กรุณาเลือกวิธีจัดส่ง",
  total: "รวม",
  submit: "ยืนยันสั่งซื้อ",
  submitting: "กำลังสั่งซื้อ...",
  editCart: "กลับไปแก้ไขตะกร้า",
  emailInvalid: "กรุณากรอกอีเมลให้ถูกต้อง",
  phoneRequired: "กรุณากรอกเบอร์โทรศัพท์",
  phoneInvalid: "กรุณากรอกเบอร์โทรศัพท์ 9-10 หลัก",
  fullNameRequired: "กรุณากรอกชื่อและนามสกุล",
  addressRequired: "กรุณากรอกที่อยู่",
  subdistrictRequired: "กรุณากรอกแขวง/ตำบล",
  districtRequired: "กรุณากรอกเขต/อำเภอ",
  provinceRequired: "กรุณากรอกจังหวัด",
  postcodeRequired: "กรุณากรอกรหัสไปรษณีย์",
  postcodeInvalid: "รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก",
} as const;

const PLACEHOLDER = "/mock/placeholder.svg";
const TERMS_CHECKBOX_ID = "checkout-accept-terms";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_ALLOWED_PATTERN = /^[0-9\s()+-]+$/;
const PHONE_DIGITS_PATTERN = /^\d{9,10}$/;
const POSTCODE_PATTERN = /^\d{5}$/;

type FormValues = {
  email: string;
  phone: string;
  fullName: string;
  address: string;
  subdistrict: string;
  district: string;
  province: string;
  postcode: string;
  notes: string;
};

type RequiredField = Exclude<keyof FormValues, "notes">;
type FormErrors = Partial<Record<RequiredField, string>>;
type BillingValues = Pick<
  FormValues,
  | "fullName"
  | "phone"
  | "address"
  | "subdistrict"
  | "district"
  | "province"
  | "postcode"
>;
type BillingErrors = Partial<Record<keyof BillingValues, string>>;
type PaymentMethodId =
  | "cashOnDelivery"
  | "card"
  | "promptpay"
  | "linepay"
  | "truemoney";
type PaymentMethodCode =
  | "cod"
  | "omise"
  | "omise_promptpay"
  | "omise_truemoney"
  | "omise_rabbit_linepay";
type PaymentMethodOption = {
  id: PaymentMethodId;
  label: string;
  description: string;
};

const INITIAL_VALUES: FormValues = {
  email: "",
  phone: "",
  fullName: "",
  address: "",
  subdistrict: "",
  district: "",
  province: "",
  postcode: "",
  notes: "",
};

const EMPTY_BILLING: BillingValues = {
  fullName: "",
  phone: "",
  address: "",
  subdistrict: "",
  district: "",
  province: "",
  postcode: "",
};

const EMPTY_CARD: CardInput = {
  name: "",
  number: "",
  expiry: "",
  cvc: "",
};

const FIELD_IDS: Record<RequiredField, string> = {
  email: "checkout-email",
  phone: "checkout-phone",
  fullName: "checkout-full-name",
  address: "checkout-address",
  subdistrict: "checkout-subdistrict",
  district: "checkout-district",
  province: "checkout-province",
  postcode: "checkout-postcode",
};

const FIELD_ORDER: RequiredField[] = [
  "email",
  "fullName",
  "address",
  "subdistrict",
  "district",
  "province",
  "postcode",
  "phone",
];

const BILLING_FIELD_ORDER: (keyof BillingValues)[] = [
  "fullName",
  "address",
  "subdistrict",
  "district",
  "province",
  "postcode",
  "phone",
];

const BILLING_FIELD_IDS: Record<keyof BillingValues, string> = {
  fullName: "billing-fullName",
  phone: "billing-phone",
  address: "billing-address",
  subdistrict: "billing-subdistrict",
  district: "billing-district",
  province: "billing-province",
  postcode: "billing-postcode",
};

// Payment methods will come from the backend.
const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "cashOnDelivery",
    label: checkoutStrings.cashOnDelivery,
    description: checkoutStrings.cashDescription,
  },
];

const OMISE_PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "card",
    label: checkoutStrings.card,
    description: checkoutStrings.cardDescription,
  },
  {
    id: "promptpay",
    label: checkoutStrings.promptPay,
    description: checkoutStrings.promptPayDescription,
  },
  {
    id: "linepay",
    label: checkoutStrings.linePay,
    description: checkoutStrings.linePayDescription,
  },
  {
    id: "truemoney",
    label: checkoutStrings.truemoney,
    description: checkoutStrings.truemoneyDescription,
  },
];

const PAYMENT_METHOD_CODES: Record<PaymentMethodId, PaymentMethodCode> = {
  cashOnDelivery: "cod",
  card: "omise",
  promptpay: "omise_promptpay",
  linepay: "omise_rabbit_linepay",
  truemoney: "omise_truemoney",
};

const sectionHeadingClass = "font-head text-[20px] font-semibold text-navy";

const selectClass =
  "h-[50px] w-full appearance-none rounded-pill border border-border bg-white px-5 pb-[3px] pt-[19px] text-[16px] leading-[20px] text-body focus-visible:ring-2 focus-visible:ring-navy/40";

const textareaClass =
  "min-h-[120px] w-full rounded-[20px] border border-border bg-white px-5 py-4 text-base text-body placeholder:text-muted focus-visible:ring-2 focus-visible:ring-navy/40";

const checkboxClass = "h-5 w-5 shrink-0 rounded-[4px] accent-navy";

type FloatingFieldProps = FloatingInputProps;

function FloatingField({
  id,
  label,
  value,
  onChange,
  error,
  type,
  inputMode,
  autoComplete,
  name,
  maxLength,
  required,
  hint,
}: FloatingFieldProps) {
  return (
    <FloatingInput
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      error={error}
      type={type}
      inputMode={inputMode}
      autoComplete={autoComplete}
      name={name}
      maxLength={maxLength}
      required={required}
      hint={hint}
    />
  );
}

function validate(values: FormValues, emailRequired: boolean = false): FormErrors {
  const errors: FormErrors = {};

  const email = values.email.trim();
  if (emailRequired && email === "") {
    errors.email = checkoutStrings.emailRequired;
  }
  if (email !== "" && !EMAIL_PATTERN.test(email)) {
    errors.email = checkoutStrings.emailInvalid;
  }

  const phone = values.phone.trim();
  if (!phone) {
    errors.phone = checkoutStrings.phoneRequired;
  } else {
    const digits = phone.replace(/\D/g, "");
    if (!PHONE_ALLOWED_PATTERN.test(phone) || !PHONE_DIGITS_PATTERN.test(digits)) {
      errors.phone = checkoutStrings.phoneInvalid;
    }
  }

  if (!splitFullName(values.fullName)) {
    errors.fullName = checkoutStrings.fullNameRequired;
  }

  if (!values.address.trim()) {
    errors.address = checkoutStrings.addressRequired;
  }

  if (!values.subdistrict.trim()) {
    errors.subdistrict = checkoutStrings.subdistrictRequired;
  }

  if (!values.district.trim()) {
    errors.district = checkoutStrings.districtRequired;
  }

  if (!values.province.trim()) {
    errors.province = checkoutStrings.provinceRequired;
  }

  const postcode = values.postcode.trim();
  if (!postcode) {
    errors.postcode = checkoutStrings.postcodeRequired;
  } else if (!POSTCODE_PATTERN.test(postcode)) {
    errors.postcode = checkoutStrings.postcodeInvalid;
  }

  return errors;
}

function validateBilling(values: BillingValues): BillingErrors {
  const errors: BillingErrors = {};

  const phone = values.phone.trim();
  if (!phone) {
    errors.phone = checkoutStrings.phoneRequired;
  } else {
    const digits = phone.replace(/\D/g, "");
    if (!PHONE_ALLOWED_PATTERN.test(phone) || !PHONE_DIGITS_PATTERN.test(digits)) {
      errors.phone = checkoutStrings.phoneInvalid;
    }
  }

  if (!splitFullName(values.fullName)) {
    errors.fullName = checkoutStrings.fullNameRequired;
  }

  if (!values.address.trim()) {
    errors.address = checkoutStrings.addressRequired;
  }

  if (!values.subdistrict.trim()) {
    errors.subdistrict = checkoutStrings.subdistrictRequired;
  }

  if (!values.district.trim()) {
    errors.district = checkoutStrings.districtRequired;
  }

  if (!values.province.trim()) {
    errors.province = checkoutStrings.provinceRequired;
  }

  const postcode = values.postcode.trim();
  if (!postcode) {
    errors.postcode = checkoutStrings.postcodeRequired;
  } else if (!POSTCODE_PATTERN.test(postcode)) {
    errors.postcode = checkoutStrings.postcodeInvalid;
  }

  return errors;
}

function BillingFields({
  values,
  errors,
  onChange,
  onThaiSelect,
}: {
  values: BillingValues;
  errors: BillingErrors;
  onChange: (field: keyof BillingValues, value: string) => void;
  onThaiSelect: (a: ThaiAddress) => void;
}) {
  return (
    <div className="mt-4">
      <h3 className="font-head text-[17px] font-semibold text-navy">ที่อยู่ใบเสร็จ</h3>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FloatingField
            id={BILLING_FIELD_IDS.fullName}
            name="billingFullName"
            label={checkoutStrings.fullNameLabel}
            type="text"
            autoComplete="name"
            value={values.fullName}
            onChange={(value) => onChange("fullName", value)}
            error={errors.fullName}
          />
        </div>

        <div className="sm:col-span-2">
          <FloatingField
            id={BILLING_FIELD_IDS.address}
            name="billingAddress"
            label={checkoutStrings.addressLabel}
            type="text"
            autoComplete="street-address"
            value={values.address}
            onChange={(value) => onChange("address", value)}
            error={errors.address}
          />
        </div>

        <div className="sm:col-span-2">
          <ThaiAddressSuggest
            field="subdistrict"
            value={values.subdistrict}
            onSelect={onThaiSelect}
          >
            {(inputProps, onUserInput) => (
              <div
                onFocus={inputProps.onFocus}
                onKeyDown={inputProps.onKeyDown}
                role={inputProps.role}
                aria-expanded={inputProps["aria-expanded"]}
                aria-controls={inputProps["aria-controls"]}
                aria-autocomplete={inputProps["aria-autocomplete"]}
                aria-activedescendant={inputProps["aria-activedescendant"]}
              >
                <FloatingField
                  id={BILLING_FIELD_IDS.subdistrict}
                  name="billingSubdistrict"
                  label={checkoutStrings.subdistrictLabel}
                  type="text"
                  autoComplete="off"
                  value={values.subdistrict}
                  onChange={(value) => {
                    onUserInput();
                    onChange("subdistrict", value);
                  }}
                  error={errors.subdistrict}
                />
              </div>
            )}
          </ThaiAddressSuggest>
        </div>

        <ThaiAddressSuggest
          field="district"
          value={values.district}
          onSelect={onThaiSelect}
        >
          {(inputProps, onUserInput) => (
            <div
              onFocus={inputProps.onFocus}
              onKeyDown={inputProps.onKeyDown}
              role={inputProps.role}
              aria-expanded={inputProps["aria-expanded"]}
              aria-controls={inputProps["aria-controls"]}
              aria-autocomplete={inputProps["aria-autocomplete"]}
              aria-activedescendant={inputProps["aria-activedescendant"]}
            >
              <FloatingField
                id={BILLING_FIELD_IDS.district}
                name="billingDistrict"
                label={checkoutStrings.districtLabel}
                type="text"
                autoComplete="off"
                value={values.district}
                onChange={(value) => {
                  onUserInput();
                  onChange("district", value);
                }}
                error={errors.district}
              />
            </div>
          )}
        </ThaiAddressSuggest>

        <div>
          <div className="relative">
            <select
              id={BILLING_FIELD_IDS.province}
              name="billingProvince"
              autoComplete="address-level1"
              value={values.province}
              onChange={(event) => onChange("province", event.target.value)}
              aria-required="true"
              aria-invalid={errors.province ? true : undefined}
              aria-describedby={errors.province ? "billing-province-error" : undefined}
              className={selectClass}
            >
              <option value="" disabled>
                เลือกจังหวัด
              </option>
              {TH_PROVINCES.map((province) => (
                <option key={province.code} value={province.code}>
                  {province.name}
                </option>
              ))}
            </select>
            <label
              htmlFor={BILLING_FIELD_IDS.province}
              className="pointer-events-none absolute left-5 top-[7px] text-[13px] leading-4 text-navy"
            >
              {checkoutStrings.provinceLabel}
            </label>
            <svg
              className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
            </svg>
          </div>
          {errors.province && (
            <p id="billing-province-error" className="mt-1 text-sm text-sale">
              {errors.province}
            </p>
          )}
        </div>

        <ThaiAddressSuggest
          field="postcode"
          value={values.postcode}
          onSelect={onThaiSelect}
        >
          {(inputProps, onUserInput) => (
            <div
              onFocus={inputProps.onFocus}
              onKeyDown={inputProps.onKeyDown}
              role={inputProps.role}
              aria-expanded={inputProps["aria-expanded"]}
              aria-controls={inputProps["aria-controls"]}
              aria-autocomplete={inputProps["aria-autocomplete"]}
              aria-activedescendant={inputProps["aria-activedescendant"]}
            >
              <FloatingField
                id={BILLING_FIELD_IDS.postcode}
                name="billingPostcode"
                label={checkoutStrings.postcodeLabel}
                type="text"
                autoComplete="off"
                inputMode="numeric"
                maxLength={5}
                value={values.postcode}
                onChange={(value) => {
                  onUserInput();
                  onChange("postcode", value);
                }}
                error={errors.postcode}
              />
            </div>
          )}
        </ThaiAddressSuggest>

        <FloatingField
          id={BILLING_FIELD_IDS.phone}
          name="billingPhone"
          label={checkoutStrings.phoneLabel}
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          value={values.phone}
          onChange={(value) => onChange("phone", value)}
          error={errors.phone}
        />
      </div>
    </div>
  );
}

function serverErrorMessage(code: string): string {
  switch (code) {
    case "redeem_threshold_not_met":
      return "ยอดสินค้าไม่รวมสินค้าแลกซื้อยังไม่ถึงเกณฑ์ กรุณานำสินค้าแลกซื้อออกหรือเพิ่มสินค้า";
    case "empty_cart":
      return "ตะกร้าว่างเปล่า";
    case "invalid_input":
      return "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง";
    case "invalid_phone":
      return "กรุณากรอกเบอร์มือถือ 10 หลักที่รับ SMS ได้";
    case "payment_failed":
      return "ชำระเงินไม่สำเร็จ กรุณาตรวจสอบข้อมูลหรือเลือกวิธีชำระอื่น";
    case "woocommerce_rest_product_out_of_stock":
    case "woocommerce_rest_product_partially_out_of_stock":
      return "สินค้าบางรายการหมดสต็อก กรุณากลับไปแก้ไขตะกร้า";
    default:
      return "ไม่สามารถสั่งซื้อได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง";
  }
}

function formatShippingTotal(cart: Cart): string {
  const shipping = cart.totals.shipping;
  if (shipping === null) {
    return cart.needsShipping ? "-" : checkoutStrings.free;
  }
  return shipping.amount === 0 ? checkoutStrings.free : formatMoney(shipping);
}

function OrderSummary({
  cart,
  onCart,
  idPrefix,
}: {
  cart: Cart;
  onCart: (cart: Cart) => void;
  idPrefix: string;
}) {
  return (
    <>
      <ul className="mt-4 space-y-4">
        {cart.items.map((item) => {
          const name = decodeHtmlEntities(item.name);
          const hasDiscount = item.regularPrice.amount > item.price.amount;
          const saveMoney = hasDiscount
            ? {
                ...item.price,
                amount:
                  (item.regularPrice.amount - item.price.amount) * item.quantity,
              }
            : null;

          return (
            <li key={item.key} className="grid grid-cols-[56px_minmax(0,1fr)_auto] gap-3">
              <div className="relative h-14 w-14">
                <img
                  src={item.image?.src ?? PLACEHOLDER}
                  alt={item.image?.alt && item.image.alt !== name ? item.image.alt : ""}
                  width={56}
                  height={56}
                  loading="lazy"
                  className="h-14 w-14 object-contain"
                />
                <span
                  role="img"
                  aria-label={`จำนวน ${item.quantity}`}
                  className="absolute -right-2 -top-2 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-navy px-1 text-[11px] font-semibold leading-none text-white"
                >
                  {item.quantity}
                </span>
              </div>

              <div className="min-w-0">
                <p className="line-clamp-3 text-[13px] font-semibold leading-[1.4] text-navy">
                  {name}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  {hasDiscount && (
                    <span className="text-[12px] text-muted line-through">
                      {formatMoney(item.regularPrice)}
                    </span>
                  )}
                  <span className="text-[13px] font-semibold text-sale">
                    {formatMoney(item.price)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1">
                <p className="text-[13px] font-semibold text-navy">
                  {formatMoney(item.lineTotal)}
                </p>
                {saveMoney && (
                  <span className="rounded-[4px] bg-page px-2 py-1 text-[11px] leading-none text-body">
                    Save {formatMoney(saveMoney)}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 border-t border-border pt-4">
        <CheckoutCouponBar cart={cart} onCart={onCart} idPrefix={idPrefix} />
      </div>

      <div className="mt-4 space-y-3 border-t border-border pt-4 text-[13px] text-body">
        <div className="flex justify-between gap-3">
          <span>{checkoutStrings.itemsTotal}</span>
          <span className="font-semibold text-navy">{formatMoney(cart.totals.items)}</span>
        </div>

        {cart.totals.discount.amount > 0 && (
          <div className="flex justify-between gap-3">
            <span>{checkoutStrings.discount}</span>
            <span>-{formatMoney(cart.totals.discount)}</span>
          </div>
        )}

        <div className="flex justify-between gap-3">
          <span>{checkoutStrings.shipping}</span>
          <span>{formatShippingTotal(cart)}</span>
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-3 border-t-2 border-border pt-4 text-navy">
        <span className="text-[20px] font-semibold">{checkoutStrings.total}</span>
        <span className="text-[22px] font-semibold">
          {formatMoney(cart.totals.total)}
        </span>
      </div>
    </>
  );
}

function usableEmail(value: string): string {
  const email = value.trim();
  return email === "" || email.endsWith("@guest.invalid") ? "" : email;
}

function valuesFromSaved(a: SavedCheckoutAddress): FormValues {
  return {
    // The backend fills a placeholder when a customer leaves the email empty.
    email: a.email.endsWith("@guest.invalid") ? "" : a.email,
    phone: a.phone,
    fullName: joinFullName(a.firstName, a.lastName),
    address: a.address1,
    subdistrict: a.subdistrict,
    district: a.district,
    province: findProvinceCode(a.province),
    postcode: a.postcode,
    notes: "",
  };
}

export function CheckoutView({
  cart,
  omisePublicKey,
  paymentFailed = false,
  savedAddresses = [],
  signedIn = false,
  accountEmail = "",
}: {
  cart: Cart;
  omisePublicKey?: string;
  paymentFailed?: boolean;
  savedAddresses?: SavedCheckoutAddress[];
  signedIn?: boolean;
  accountEmail?: string;
}) {
  const router = useRouter();
  const [currentCart, setCurrentCart] = useState(cart);
  const [addressChoice, setAddressChoice] = useState<string>(
    savedAddresses[0]?.id ?? "new",
  );
  const [choosingAddress, setChoosingAddress] = useState(false);
  const [values, setValues] = useState<FormValues>(() => {
    const saved = savedAddresses[0];
    return saved
      ? {
          ...valuesFromSaved(saved),
          email: usableEmail(saved.email) || usableEmail(accountEmail),
        }
      : { ...INITIAL_VALUES, email: usableEmail(accountEmail) };
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [billingSame, setBillingSame] = useState(true);
  const [billingValues, setBillingValues] = useState<BillingValues>(EMPTY_BILLING);
  const [billingErrors, setBillingErrors] = useState<BillingErrors>({});
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [otpOpen, setOtpOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>(
    omisePublicKey ? "card" : "cashOnDelivery",
  );
  const [card, setCard] = useState<CardInput>(EMPTY_CARD);
  const [cardErrors, setCardErrors] = useState<CardErrors>({});
  const [truemoneyPhone, setTruemoneyPhone] = useState<string | null>(null);
  const [truemoneyPhoneError, setTruemoneyPhoneError] = useState("");
  const [notesRequested, setNotesRequested] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState("");
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [shippingRequestPending, setShippingRequestPending] = useState(false);
  const [shippingUpdating, setShippingUpdating] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const phoneCheckPending = useRef(false);
  const shippingRequestId = useRef(0);
  const lastShippingAddressKey = useRef("");
  const initialShippingLoaded = useRef(false);
  const beginCheckoutTracked = useRef(false);

  const availablePaymentMethods: PaymentMethodOption[] = omisePublicKey
    ? [...PAYMENT_METHODS, ...OMISE_PAYMENT_METHODS]
    : PAYMENT_METHODS;

  const shippingRates = currentCart.shippingPackages.flatMap((pkg) =>
    pkg.rates.map((rate) => ({ packageId: pkg.packageId, rate })),
  );
  const shippingAddressEntered =
    values.province !== "" && POSTCODE_PATTERN.test(values.postcode);
  const hasSelectedShippingRate = currentCart.shippingPackages.some((pkg) =>
    pkg.rates.some((rate) => rate.selected),
  );

  async function refreshShippingRates(state: string, postcode: string, city: string) {
    if (state === "" || !POSTCODE_PATTERN.test(postcode)) return;

    const addressKey = JSON.stringify([state, postcode, city]);
    if (lastShippingAddressKey.current === addressKey) return;
    lastShippingAddressKey.current = addressKey;

    const requestId = ++shippingRequestId.current;
    setShippingRequestPending(true);
    setShippingUpdating(true);

    let result: Awaited<ReturnType<typeof updateShippingAddress>>;
    try {
      result = await updateShippingAddress({ state, postcode, city });
    } catch {
      result = { ok: false, code: "unavailable" };
    }
    if (requestId !== shippingRequestId.current) return;

    setShippingRequestPending(false);
    setShippingUpdating(false);
    if (!result.ok) lastShippingAddressKey.current = "";

    if (result.ok) {
      setCurrentCart(result.cart);
    } else if (result.cart) {
      setCurrentCart(result.cart);
    }
  }

  async function handleShippingRateChange(packageId: number, rateId: string) {
    const requestId = ++shippingRequestId.current;
    setShippingRequestPending(true);
    setShippingUpdating(false);

    let result: Awaited<ReturnType<typeof selectShippingRate>>;
    try {
      result = await selectShippingRate(packageId, rateId);
    } catch {
      result = { ok: false, code: "unavailable" };
    }
    if (requestId !== shippingRequestId.current) return;

    setShippingRequestPending(false);

    if (result.ok) {
      setCurrentCart(result.cart);
    } else if (result.cart) {
      setCurrentCart(result.cart);
    }
  }

  function handleProvinceChange(province: string) {
    updateField("province", province);
    void refreshShippingRates(province, values.postcode, values.district);
  }

  function handlePostcodeBlur() {
    void refreshShippingRates(values.province, values.postcode, values.district);
  }

  function handleThaiAddressSelect(a: ThaiAddress) {
    const provinceCode = TH_PROVINCES.find((p) => p.name === a.province)?.code ?? "";
    const nextValues = {
      ...values,
      subdistrict: a.subdistrict,
      district: a.district,
      postcode: a.postcode,
      province: provinceCode,
    };
    setValues(nextValues);
    setServerError("");
    setErrors((prev) => {
      const next = { ...prev };
      delete next.subdistrict;
      delete next.district;
      delete next.province;
      delete next.postcode;
      return next;
    });
    void refreshShippingRates(provinceCode, a.postcode, a.district);
  }

  function handleBillingThaiSelect(a: ThaiAddress) {
    const provinceCode = TH_PROVINCES.find((p) => p.name === a.province)?.code ?? "";
    setBillingValues((prev) => ({
      ...prev,
      subdistrict: a.subdistrict,
      district: a.district,
      postcode: a.postcode,
      province: provinceCode,
    }));
    setBillingErrors((prev) => {
      const next = { ...prev };
      delete next.subdistrict;
      delete next.district;
      delete next.province;
      delete next.postcode;
      return next;
    });
  }

  function updateField(field: keyof FormValues, value: string) {
    setValues((prev) => {
      const next = { ...prev };
      next[field] = value;
      return next;
    });
    setServerError("");

    if (field !== "notes") {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as RequiredField];
        return next;
      });
    }
  }

  function updateBillingField(field: keyof BillingValues, value: string) {
    setBillingValues((prev) => {
      const next = { ...prev };
      next[field] = value;
      return next;
    });
    setBillingErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function updateCardField(field: keyof CardInput, value: string) {
    setCard((prev) => ({ ...prev, [field]: value }));
    setServerError("");
    setCardErrors((prev) => {
      if (!prev[field]) return prev;

      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handleSelectAddress(id: string) {
    setAddressChoice(id);
    setErrors({});
    setServerError("");

    if (id === "new") {
      setValues((prev) => ({ ...INITIAL_VALUES, email: prev.email, notes: prev.notes }));
      return;
    }

    const saved = savedAddresses.find((address) => address.id === id);
    if (!saved) return;

    setChoosingAddress(false);

    const next = valuesFromSaved(saved);
    setValues((prev) => ({
      ...next,
      email: next.email !== "" ? next.email : prev.email !== "" ? prev.email : usableEmail(accountEmail),
      notes: prev.notes,
    }));
    void refreshShippingRates(next.province, next.postcode, next.district);
  }

  useEffect(() => {
    if (initialShippingLoaded.current || !savedAddresses[0]) return;
    initialShippingLoaded.current = true;
    const first = savedAddresses[0];
    void refreshShippingRates(findProvinceCode(first.province), first.postcode, first.district);
  }, []);

  useEffect(() => {
    if (beginCheckoutTracked.current) return;
    beginCheckoutTracked.current = true;
    pushEvent(buildBeginCheckoutEvent(cart));
  }, [cart]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phoneCheckPending.current) return;

    const nextErrors = validate(values, signedIn);
    setErrors(nextErrors);
    setTermsError(acceptedTerms ? "" : checkoutStrings.termsError);

    const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field]);

    if (firstInvalid) {
      if (addressChoice !== "new") {
        setAddressChoice("new");
      }
      window.requestAnimationFrame(() => {
        document.getElementById(FIELD_IDS[firstInvalid])?.focus();
      });
      return;
    }

    if (!billingSame) {
      const nextBillingErrors = validateBilling(billingValues);
      setBillingErrors(nextBillingErrors);

      const firstBillingInvalid = BILLING_FIELD_ORDER.find(
        (field) => nextBillingErrors[field],
      );

      if (firstBillingInvalid) {
        window.requestAnimationFrame(() => {
          document.getElementById(BILLING_FIELD_IDS[firstBillingInvalid])?.focus();
        });
        return;
      }
    }

    if (!acceptedTerms) {
      window.requestAnimationFrame(() => {
        document.getElementById(TERMS_CHECKBOX_ID)?.focus();
      });
      return;
    }

    if (currentCart.needsShipping && !hasSelectedShippingRate) {
      setServerError(checkoutStrings.shippingRequired);
      return;
    }

    let omiseToken: string | undefined;

    if (paymentMethod === "card") {
      const nextCardErrors = validateCard(card);
      setCardErrors(nextCardErrors);

      if (Object.keys(nextCardErrors).length > 0) {
        return;
      }
    }

    if (paymentMethod === "truemoney") {
      const rawPhone = (truemoneyPhone ?? values.phone).trim().replace(/[\s-]/g, "");
      if (!/^0\d{9}$/.test(rawPhone)) {
        setTruemoneyPhoneError(checkoutStrings.truemoneyPhoneRequired);
        return;
      }
      setTruemoneyPhoneError("");
    }

    setPending(true);
    setServerError("");

    phoneCheckPending.current = true;
    let phoneCheck: Awaited<ReturnType<typeof checkPhoneVerification>> | null = null;
    try {
      phoneCheck = await checkPhoneVerification(values.phone);
    } catch {
      phoneCheck = null;
    } finally {
      phoneCheckPending.current = false;
    }

    if (!phoneCheck) {
      setServerError(serverErrorMessage("unavailable"));
      setPending(false);
      return;
    }

    if (!phoneCheck.ok) {
      setServerError(serverErrorMessage(phoneCheck.code));
      setPending(false);
      return;
    }

    if (phoneCheck.required) {
      setPending(false);
      setOtpOpen(true);
      return;
    }

    if (paymentMethod === "card") {
      if (!omisePublicKey) {
        setServerError(checkoutStrings.paymentConnectionError);
        setPending(false);
        return;
      }

      const tokenResult = await createCardToken(omisePublicKey, card);

      if (!tokenResult.ok) {
        setServerError(
          tokenResult.code === "card_declined"
            ? checkoutStrings.cardDeclined
            : checkoutStrings.paymentConnectionError,
        );
        setPending(false);
        return;
      }

      omiseToken = tokenResult.token;
      setCard(EMPTY_CARD);
      setCardErrors({});
    }

    const shippingName = splitFullName(values.fullName);
    const billingName = billingSame ? null : splitFullName(billingValues.fullName);

    const result = await placeOrder({
      email: values.email,
      phone: values.phone,
      first_name: shippingName?.firstName ?? "",
      last_name: shippingName?.lastName ?? "",
      address_1: values.address,
      address_2: values.subdistrict,
      city: values.district,
      state: values.province,
      postcode: values.postcode,
      ...(billingSame
        ? {}
        : {
            billing: {
              first_name: billingName?.firstName ?? "",
              last_name: billingName?.lastName ?? "",
              phone: billingValues.phone,
              address_1: billingValues.address,
              address_2: billingValues.subdistrict,
              city: billingValues.district,
              state: billingValues.province,
              postcode: billingValues.postcode,
            },
          }),
      payment_method: PAYMENT_METHOD_CODES[paymentMethod],
      customer_note: notesRequested ? values.notes : "",
      marketing_opt_in: marketingOptIn,
      ...(omiseToken ? { omise_token: omiseToken } : {}),
      ...(paymentMethod === "truemoney"
        ? { truemoney_phone: (truemoneyPhone ?? values.phone).trim().replace(/[\s-]/g, "") }
        : {}),
    });

    if (result.ok) {
      if (result.redirectUrl !== "") {
        window.location.assign(result.redirectUrl);
        return;
      }

      if (result.qrUrl !== "") {
        router.push(
          `/checkout/pay/?order=${result.orderId}&key=${encodeURIComponent(result.orderKey)}`,
        );
        return;
      }

      router.push(
        `/checkout/pay/?order=${result.orderId}&key=${encodeURIComponent(result.orderKey)}&pm=${result.paymentMethod}`,
      );
      return;
    }

    if (result.code === "phone_verification_required") {
      setPending(false);
      setOtpOpen(true);
      return;
    }

    setServerError(serverErrorMessage(result.code));
    setPending(false);
  }

  return (
    <main className="container-home pt-5 pb-10">
      <h1 className="sr-only">{checkoutStrings.title}</h1>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-[80px]">
        <details className="group rounded-[20px] border border-border bg-white lg:hidden [interpolate-size:allow-keywords] details-content:h-0 details-content:overflow-clip details-content:transition-[height,content-visibility] details-content:duration-300 details-content:ease-out details-content:[transition-behavior:allow-discrete] open:details-content:h-auto motion-reduce:details-content:transition-none">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 border-border px-4 py-4 group-open:border-b [&::-webkit-details-marker]:hidden">
            <h2 className="font-head text-[20px] font-semibold text-navy">
              {checkoutStrings.summaryHeading}
            </h2>
            <svg
              className="h-4 w-4 shrink-0 text-navy transition-transform group-open:rotate-180"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <div className="p-4 opacity-0 transition-opacity duration-300 ease-out group-open:opacity-100 group-open:starting:opacity-0 motion-reduce:transition-none">
            <OrderSummary cart={currentCart} onCart={setCurrentCart} idPrefix="m" />
          </div>
        </details>

        <section className="min-w-0 rounded-[20px] border border-border bg-white p-4 sm:p-[30px]">
          {(paymentFailed || serverError) && (
            <div className="mb-6 space-y-3">
              {paymentFailed && (
                <div
                  role="alert"
                  className="rounded-pill border border-border bg-page px-4 py-3 text-sm text-body"
                >
                  ชำระเงินไม่สำเร็จ ตะกร้าของคุณยังอยู่ กรุณาลองใหม่อีกครั้งหรือเลือกวิธีชำระอื่น
                </div>
              )}

              {serverError && (
                <div
                  role="alert"
                  className="rounded-pill border border-border bg-page px-4 py-3 text-sm text-body"
                >
                  {serverError}
                </div>
              )}
            </div>
          )}

          {!signedIn && (
            <LoginModal
              ariaLabel={checkoutStrings.loginPrompt}
              className="text-[13px] text-body underline hover:text-navy focus-visible:ring-2 focus-visible:ring-navy/40"
              lineFirst
            >
              {checkoutStrings.loginPrompt}
            </LoginModal>
          )}

          <form ref={formRef} id="checkout-form" noValidate onSubmit={handleSubmit} className="space-y-8">
            <section>
              <h2 className={sectionHeadingClass}>{checkoutStrings.contactSection}</h2>
              <div className="mt-4">
                <FloatingField
                  id={FIELD_IDS.email}
                  name="email"
                  label={signedIn ? checkoutStrings.emailLabelRequired : checkoutStrings.emailLabel}
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={values.email}
                  onChange={(value) => updateField("email", value)}
                  error={errors.email}
                  required={signedIn}
                />
              </div>
            </section>

            <section>
              <h2 className={sectionHeadingClass}>{checkoutStrings.shippingSection}</h2>

              {savedAddresses.length > 0 ? (
                addressChoice === "new" || choosingAddress ? (
                  <SavedAddressPicker
                    addresses={savedAddresses}
                    selected={addressChoice}
                    onSelect={handleSelectAddress}
                  />
                ) : (
                  <SavedAddressSummary
                    address={
                      savedAddresses.find((a) => a.id === addressChoice) ??
                      savedAddresses[0]
                    }
                    onEdit={() => setChoosingAddress(true)}
                  />
                )
              ) : null}

              {addressChoice === "new" && (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <FloatingField
                      id={FIELD_IDS.fullName}
                      name="fullName"
                      label={checkoutStrings.fullNameLabel}
                      type="text"
                      autoComplete="name"
                      value={values.fullName}
                      onChange={(value) => updateField("fullName", value)}
                      error={errors.fullName}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <FloatingField
                      id={FIELD_IDS.address}
                      name="address"
                      label={checkoutStrings.addressLabel}
                      type="text"
                      autoComplete="street-address"
                      value={values.address}
                      onChange={(value) => updateField("address", value)}
                      error={errors.address}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <ThaiAddressSuggest
                      field="subdistrict"
                      value={values.subdistrict}
                      onSelect={handleThaiAddressSelect}
                    >
                      {(inputProps, onUserInput) => (
                        <div
                          onFocus={inputProps.onFocus}
                          onKeyDown={inputProps.onKeyDown}
                          role={inputProps.role}
                          aria-expanded={inputProps["aria-expanded"]}
                          aria-controls={inputProps["aria-controls"]}
                          aria-autocomplete={inputProps["aria-autocomplete"]}
                          aria-activedescendant={inputProps["aria-activedescendant"]}
                        >
                          <FloatingField
                            id={FIELD_IDS.subdistrict}
                            name="subdistrict"
                            label={checkoutStrings.subdistrictLabel}
                            type="text"
                            autoComplete="off"
                            value={values.subdistrict}
                            onChange={(value) => {
                              onUserInput();
                              updateField("subdistrict", value);
                            }}
                            error={errors.subdistrict}
                          />
                        </div>
                      )}
                    </ThaiAddressSuggest>
                  </div>

                  <ThaiAddressSuggest
                    field="district"
                    value={values.district}
                    onSelect={handleThaiAddressSelect}
                  >
                    {(inputProps, onUserInput) => (
                      <div
                        onFocus={inputProps.onFocus}
                        onKeyDown={inputProps.onKeyDown}
                        role={inputProps.role}
                        aria-expanded={inputProps["aria-expanded"]}
                        aria-controls={inputProps["aria-controls"]}
                        aria-autocomplete={inputProps["aria-autocomplete"]}
                        aria-activedescendant={inputProps["aria-activedescendant"]}
                      >
                        <FloatingField
                          id={FIELD_IDS.district}
                          name="district"
                          label={checkoutStrings.districtLabel}
                          type="text"
                          autoComplete="off"
                          value={values.district}
                          onChange={(value) => {
                            onUserInput();
                            updateField("district", value);
                          }}
                          error={errors.district}
                        />
                      </div>
                    )}
                  </ThaiAddressSuggest>

                  <div>
                    <div className="relative">
                      <select
                        id={FIELD_IDS.province}
                        name="province"
                        autoComplete="address-level1"
                        value={values.province}
                        onChange={(event) => handleProvinceChange(event.target.value)}
                        aria-required="true"
                        aria-invalid={errors.province ? true : undefined}
                        aria-describedby={
                          errors.province ? "checkout-province-error" : undefined
                        }
                        className={selectClass}
                      >
                        <option value="" disabled>
                          เลือกจังหวัด
                        </option>
                        {TH_PROVINCES.map((province) => (
                          <option key={province.code} value={province.code}>
                            {province.name}
                          </option>
                        ))}
                      </select>
                      <label
                        htmlFor={FIELD_IDS.province}
                        className="pointer-events-none absolute left-5 top-[7px] text-[13px] leading-4 text-navy"
                      >
                        {checkoutStrings.provinceLabel}
                      </label>
                      <svg
                        className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-navy"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
                      </svg>
                    </div>
                    {errors.province && (
                      <p id="checkout-province-error" className="mt-1 text-sm text-sale">
                        {errors.province}
                      </p>
                    )}
                  </div>

                  <div onBlur={handlePostcodeBlur}>
                    <ThaiAddressSuggest
                      field="postcode"
                      value={values.postcode}
                      onSelect={handleThaiAddressSelect}
                    >
                      {(inputProps, onUserInput) => (
                        <div
                          onFocus={inputProps.onFocus}
                          onKeyDown={inputProps.onKeyDown}
                          role={inputProps.role}
                          aria-expanded={inputProps["aria-expanded"]}
                          aria-controls={inputProps["aria-controls"]}
                          aria-autocomplete={inputProps["aria-autocomplete"]}
                          aria-activedescendant={inputProps["aria-activedescendant"]}
                        >
                          <FloatingField
                            id={FIELD_IDS.postcode}
                            name="postcode"
                            label={checkoutStrings.postcodeLabel}
                            type="text"
                            autoComplete="off"
                            inputMode="numeric"
                            maxLength={5}
                            value={values.postcode}
                            onChange={(value) => {
                              onUserInput();
                              updateField("postcode", value);
                            }}
                            error={errors.postcode}
                          />
                        </div>
                      )}
                    </ThaiAddressSuggest>
                  </div>

                  <FloatingField
                    id={FIELD_IDS.phone}
                    name="phone"
                    label={checkoutStrings.phoneLabel}
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    value={values.phone}
                    onChange={(value) => updateField("phone", value)}
                    error={errors.phone}
                    hint={checkoutStrings.phoneHint}
                  />
                </div>
              )}

              <label className="mt-4 flex items-start gap-2 text-[13px] leading-[1.5] text-navy">
                <input
                  type="checkbox"
                  checked={billingSame}
                  onChange={(event) => {
                    setBillingSame(event.target.checked);
                    if (event.target.checked) setBillingErrors({});
                  }}
                  className={checkboxClass}
                />
                <span>{checkoutStrings.billingAddressSame}</span>
              </label>

              {!billingSame && (
                <BillingFields
                  values={billingValues}
                  errors={billingErrors}
                  onChange={updateBillingField}
                  onThaiSelect={handleBillingThaiSelect}
                />
              )}
            </section>

            <section>
              <h2 className={sectionHeadingClass}>
                {checkoutStrings.shippingMethodSection}
              </h2>

              {shippingRates.length > 0 ? (
                <div className="mt-4 space-y-2">
                  {shippingRates.map(({ packageId, rate }) => (
                    <div
                      key={`${packageId}:${rate.rateId}`}
                      className="flex h-[50px] items-center justify-between gap-3 rounded-[4px] border border-border bg-white px-4"
                    >
                      <label className="flex cursor-pointer items-center gap-3">
                        <input
                          type="radio"
                          name={`shippingMethod-${packageId}`}
                          value={rate.rateId}
                          checked={rate.selected}
                          onChange={() => {
                            void handleShippingRateChange(packageId, rate.rateId);
                          }}
                          disabled={shippingRequestPending}
                          className="h-5 w-5 accent-navy"
                        />
                        <span className="text-[15px] text-navy">{decodeHtmlEntities(rate.name)}</span>
                      </label>
                      <span className="text-[15px] text-navy">
                        {rate.price.amount === 0
                          ? checkoutStrings.free
                          : formatMoney(rate.price)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : !currentCart.needsShipping || !shippingAddressEntered ? (
                <div className="mt-4 flex h-[50px] items-center justify-between gap-3 rounded-[4px] border border-border bg-white px-4">
                  <span className="text-[15px] text-navy">
                    {checkoutStrings.standardShipping}
                  </span>
                  <span className="text-[15px] text-navy">{checkoutStrings.free}</span>
                </div>
              ) : (
                <p className="mt-4 text-[13px] text-sale">
                  {checkoutStrings.shippingUnavailable}
                </p>
              )}

              {shippingUpdating && (
                <p className="mt-2 text-[13px] text-muted">
                  {checkoutStrings.shippingCalculating}
                </p>
              )}
            </section>

            <section>
              <h2 className={sectionHeadingClass}>
                {checkoutStrings.paymentMethodSection}
              </h2>

              <div className="mt-4 overflow-hidden rounded-[4px] border border-border bg-white">
                {availablePaymentMethods.map((method) => {
                  const isSelected = paymentMethod === method.id;

                  return (
                    <div
                      key={method.id}
                      className={`border-b border-border last:border-b-0 relative transition-colors duration-200 ease-out motion-reduce:transition-none${isSelected ? " bg-sky-soft" : ""}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-0 h-full w-[3px] bg-navy origin-center transition-transform duration-200 ease-out motion-reduce:transition-none ${isSelected ? "scale-y-100" : "scale-y-0"}`}
                      />
                      <label className={`flex min-h-[50px] cursor-pointer items-center gap-3 px-4 py-2 transition-colors duration-200 ease-out motion-reduce:transition-none active:bg-hover-grey ${isSelected ? "hover:bg-transparent" : "hover:bg-hover-grey"}`}>
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={method.id}
                          checked={isSelected}
                          onChange={() => setPaymentMethod(method.id)}
                          className="h-5 w-5 shrink-0 accent-navy"
                        />
                        <span className={`text-[15px] text-navy transition-colors duration-200${isSelected ? " font-semibold" : ""}`}>{method.label}</span>
                      </label>

                      {isSelected && (
                        <div className="pb-4 pl-4 pr-4 sm:pl-[48px] motion-safe:animate-[pay-rise_0.35s_ease-out_both]">
                          <p className="text-[14px] leading-[1.5] text-body">
                            {method.description}
                          </p>

                          {method.id === "card" && (
                            <div className="mt-4">
                              <OmiseCardFields
                                value={card}
                                errors={cardErrors}
                                onChange={updateCardField}
                              />
                            </div>
                          )}

                          {method.id === "truemoney" && (
                            <div className="mt-4">
                              <FloatingField
                                id="checkout-truemoney-phone"
                                name="truemoneyPhone"
                                label={checkoutStrings.truemoneyPhoneLabel}
                                type="tel"
                                inputMode="tel"
                                maxLength={12}
                                value={truemoneyPhone ?? values.phone}
                                onChange={(value) => {
                                  setTruemoneyPhone(value);
                                  setTruemoneyPhoneError("");
                                }}
                                error={truemoneyPhoneError}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <div className="space-y-4">
              <div>
                <label className="flex cursor-pointer items-start gap-2 text-[13px] leading-[1.5] text-navy">
                  <input
                    type="checkbox"
                    checked={notesRequested}
                    onChange={(event) => setNotesRequested(event.target.checked)}
                    className={checkboxClass}
                  />
                  <span>{checkoutStrings.notesRequest}</span>
                </label>

                {notesRequested && (
                  <div className="mt-3">
                    <label htmlFor="checkout-notes" className="sr-only">
                      {checkoutStrings.notesLabel}
                    </label>
                    <textarea
                      id="checkout-notes"
                      name="notes"
                      rows={4}
                      value={values.notes}
                      onChange={(event) => updateField("notes", event.target.value)}
                      placeholder={checkoutStrings.notesPlaceholder}
                      className={textareaClass}
                    />
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor={TERMS_CHECKBOX_ID}
                  className="flex cursor-pointer items-start gap-2 text-[13px] leading-[1.5] text-navy"
                >
                  <input
                    id={TERMS_CHECKBOX_ID}
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(event) => {
                      setAcceptedTerms(event.target.checked);
                      if (event.target.checked) {
                        setTermsError("");
                      }
                    }}
                    aria-required="true"
                    aria-invalid={termsError ? true : undefined}
                    aria-describedby={termsError ? "checkout-terms-error" : undefined}
                    className={checkboxClass}
                  />
                  <span>
                    ฉันได้อ่านและยอมรับ{" "}
                    <Link
                      href="/terms-and-conditions"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      ข้อกำหนดและเงื่อนไข
                    </Link>{" "}
                    พร้อมทั้งรับทราบถึง{" "}
                    <Link
                      href="/privacy/information"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      ประกาศคุ้มครองข้อมูลส่วนบุคคล
                    </Link>{" "}
                    ของ บริษัท 1577 อินฟินิท จำกัด ตามที่ปรากฏในลิงก์เรียบร้อยแล้ว
                  </span>
                </label>
                {termsError && (
                  <p id="checkout-terms-error" className="mt-1 text-sm text-sale">
                    {termsError}
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer items-start gap-2 text-[13px] leading-[1.5] text-navy">
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(event) => setMarketingOptIn(event.target.checked)}
                  className={checkboxClass}
                />
                <span>{checkoutStrings.marketingOptIn}</span>
              </label>
            </div>

            <div className="border-t border-border pt-6">
              <button
                type="submit"
                form="checkout-form"
                disabled={pending}
                aria-busy={pending}
                className="inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-pill bg-navy px-6 text-[15px] font-semibold text-white transition-[transform,background-color,opacity] duration-200 ease-out enabled:hover:bg-navy/90 enabled:hover:-translate-y-[1px] active:translate-y-0 active:scale-[0.99] disabled:hover:translate-y-0 disabled:cursor-not-allowed motion-reduce:transition-none motion-reduce:transform-none focus-visible:ring-2 focus-visible:ring-navy/40 focus-visible:ring-offset-2 disabled:opacity-60 lg:h-[66px]"
              >
                {pending ? <DotSpinner size={18} tone="light" /> : null}
                {pending ? checkoutStrings.submitting : checkoutStrings.submit}
              </button>

              <Link
                href="/cart/"
                className="mt-3 inline-flex w-full items-center justify-center rounded-pill text-[13px] text-body transition-colors duration-200 hover:text-navy hover:underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-navy/40 motion-reduce:transition-none"
              >
                {checkoutStrings.editCart}
              </Link>
            </div>
          </form>
        </section>

        <aside className="hidden rounded-[20px] border border-border bg-white p-4 lg:sticky lg:top-[90px] lg:block">
          <h2 className="font-head text-[20px] font-semibold text-navy">
            {checkoutStrings.summaryHeading}
          </h2>
          <OrderSummary cart={currentCart} onCart={setCurrentCart} idPrefix="d" />
        </aside>
      </div>

      {otpOpen && (
        <PhoneOtpDialog
          phone={values.phone}
          onVerified={() => {
            setOtpOpen(false);
            setServerError("");
            formRef.current?.requestSubmit();
          }}
          onClose={() => {
            setOtpOpen(false);
            setPending(false);
          }}
        />
      )}
    </main>
  );
}
