"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { placeOrder } from "@/app/checkout/actions";
import { OmiseCardFields } from "@/components/checkout/OmiseCardFields";
import { TH_PROVINCES } from "@/config/thProvinces";
import { decodeHtmlEntities } from "@/lib/htmlEntities";
import { formatMoney } from "@/lib/money";
import {
  createCardToken,
  validateCard,
  type CardErrors,
  type CardInput,
} from "@/lib/omise/omise-client";
import type { Cart } from "@/lib/woocommerce/cart-types";

const checkoutStrings = {
  title: "ชำระเงิน",
  contactSection: "ข้อมูลติดต่อ",
  emailLabel: "อีเมล*",
  emailPlaceholder: "อีเมล",
  phoneLabel: "เบอร์โทรศัพท์*",
  phonePlaceholder: "เบอร์โทรศัพท์",
  shippingSection: "ที่อยู่จัดส่ง",
  firstNameLabel: "ชื่อ*",
  lastNameLabel: "นามสกุล*",
  addressLabel: "ที่อยู่ (บ้านเลขที่ ถนน)*",
  subdistrictLabel: "แขวง/ตำบล*",
  districtLabel: "เขต/อำเภอ*",
  provinceLabel: "จังหวัด*",
  postcodeLabel: "รหัสไปรษณีย์*",
  shippingMethodSection: "วิธีจัดส่ง",
  standardShipping: "จัดส่งมาตรฐาน",
  free: "ฟรี",
  paymentMethodSection: "วิธีชำระเงิน",
  bankTransfer: "โอนเงินผ่านธนาคาร",
  cashOnDelivery: "เก็บเงินปลายทาง",
  bankDescription: "กรุณาโอนเงินเข้าบัญชีร้านค้า แล้วแนบหลักฐานการโอน",
  cashDescription: "ชำระเงินกับพนักงานจัดส่งเมื่อได้รับสินค้า",
  card: "บัตรเครดิต/บัตรเดบิต",
  promptPay: "พร้อมเพย์ (PromptPay QR)",
  mobileBanking: "โมบายแบงก์กิ้ง",
  linePay: "Rabbit LINE Pay",
  cardDescription: "ชำระด้วยบัตรเครดิตหรือบัตรเดบิตผ่าน Omise",
  promptPayDescription: "สแกน QR พร้อมเพย์เพื่อชำระเงิน",
  mobileBankingDescription: "เลือกธนาคารเพื่อชำระเงินผ่านแอปโมบายแบงก์กิ้ง",
  linePayDescription: "ชำระเงินผ่าน Rabbit LINE Pay",
  bankSelectionLabel: "เลือกธนาคาร",
  bankRequired: "กรุณาเลือกธนาคาร",
  cardDeclined: "ไม่สามารถใช้บัตรนี้ได้ กรุณาตรวจสอบข้อมูลบัตร",
  paymentConnectionError: "เชื่อมต่อระบบชำระเงินไม่ได้ กรุณาลองใหม่อีกครั้ง",
  notesSection: "หมายเหตุถึงร้าน",
  notesLabel: "หมายเหตุถึงร้าน",
  notesPlaceholder: "ข้อความถึงร้าน (ไม่บังคับ)",
  summaryHeading: "สรุปคำสั่งซื้อ",
  itemsTotal: "ยอดรวมสินค้า",
  discount: "ส่วนลด",
  shipping: "ค่าจัดส่ง",
  total: "ยอดสุทธิ",
  submit: "สั่งซื้อ",
  submitting: "กำลังสั่งซื้อ...",
  editCart: "กลับไปแก้ไขตะกร้า",
  emailRequired: "กรุณากรอกอีเมล",
  emailInvalid: "กรุณากรอกอีเมลให้ถูกต้อง",
  phoneRequired: "กรุณากรอกเบอร์โทรศัพท์",
  phoneInvalid: "กรุณากรอกเบอร์โทรศัพท์ 9-10 หลัก",
  firstNameRequired: "กรุณากรอกชื่อ",
  lastNameRequired: "กรุณากรอกนามสกุล",
  addressRequired: "กรุณากรอกที่อยู่",
  subdistrictRequired: "กรุณากรอกแขวง/ตำบล",
  districtRequired: "กรุณากรอกเขต/อำเภอ",
  provinceRequired: "กรุณากรอกจังหวัด",
  postcodeRequired: "กรุณากรอกรหัสไปรษณีย์",
  postcodeInvalid: "รหัสไปรษณีย์ต้องเป็นตัวเลข 5 หลัก",
} as const;

const PLACEHOLDER = "/mock/placeholder.svg";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_ALLOWED_PATTERN = /^[0-9\s()+-]+$/;
const PHONE_DIGITS_PATTERN = /^\d{9,10}$/;
const POSTCODE_PATTERN = /^\d{5}$/;

type FormValues = {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  address: string;
  subdistrict: string;
  district: string;
  province: string;
  postcode: string;
  notes: string;
};

type RequiredField = Exclude<keyof FormValues, "notes">;
type FormErrors = Partial<Record<RequiredField, string>>;
type PaymentMethodId =
  | "bankTransfer"
  | "cashOnDelivery"
  | "card"
  | "promptpay"
  | "mobileBanking"
  | "linePay";
type PaymentMethodCode =
  | "bacs"
  | "cod"
  | "omise"
  | "omise_promptpay"
  | "omise_mobilebanking"
  | "omise_rabbit_linepay";
type PaymentMethodOption = {
  id: PaymentMethodId;
  label: string;
  description: string;
};

const INITIAL_VALUES: FormValues = {
  email: "",
  phone: "",
  firstName: "",
  lastName: "",
  address: "",
  subdistrict: "",
  district: "",
  province: "",
  postcode: "",
  notes: "",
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
  firstName: "checkout-first-name",
  lastName: "checkout-last-name",
  address: "checkout-address",
  subdistrict: "checkout-subdistrict",
  district: "checkout-district",
  province: "checkout-province",
  postcode: "checkout-postcode",
};

const FIELD_ORDER: RequiredField[] = [
  "email",
  "phone",
  "firstName",
  "lastName",
  "address",
  "subdistrict",
  "district",
  "province",
  "postcode",
];

// Shipping options will come from WooCommerce shipping zones.
const SHIPPING_METHOD = {
  id: "standard",
  label: checkoutStrings.standardShipping,
  price: checkoutStrings.free,
};

// Payment methods will come from the backend.
const PAYMENT_METHODS: PaymentMethodOption[] = [
  {
    id: "bankTransfer",
    label: checkoutStrings.bankTransfer,
    description: checkoutStrings.bankDescription,
  },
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
    id: "mobileBanking",
    label: checkoutStrings.mobileBanking,
    description: checkoutStrings.mobileBankingDescription,
  },
  {
    id: "linePay",
    label: checkoutStrings.linePay,
    description: checkoutStrings.linePayDescription,
  },
];

const PAYMENT_METHOD_CODES: Record<PaymentMethodId, PaymentMethodCode> = {
  bankTransfer: "bacs",
  cashOnDelivery: "cod",
  card: "omise",
  promptpay: "omise_promptpay",
  mobileBanking: "omise_mobilebanking",
  linePay: "omise_rabbit_linepay",
};

const MOBILE_BANKING_BANKS = [
  { id: "mobile_banking_kbank", label: "ธนาคารกสิกรไทย (K PLUS)" },
  { id: "mobile_banking_scb", label: "ธนาคารไทยพาณิชย์ (SCB Easy)" },
  { id: "mobile_banking_bay", label: "ธนาคารกรุงศรี (KMA)" },
  { id: "mobile_banking_bbl", label: "ธนาคารกรุงเทพ (Bualuang mBanking)" },
  { id: "mobile_banking_ktb", label: "ธนาคารกรุงไทย (Krungthai NEXT)" },
] as const;

type MobileBankingBank = (typeof MOBILE_BANKING_BANKS)[number]["id"];

const inputClass =
  "h-[50px] w-full rounded-pill border border-border bg-white px-5 text-base text-navy placeholder:text-muted focus-visible:ring-2 focus-visible:ring-navy/40";

const textareaClass =
  "min-h-[120px] w-full rounded-[20px] border border-border bg-white px-5 py-4 text-base text-navy placeholder:text-muted focus-visible:ring-2 focus-visible:ring-navy/40";

function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {};

  const email = values.email.trim();
  if (!email) {
    errors.email = checkoutStrings.emailRequired;
  } else if (!EMAIL_PATTERN.test(email)) {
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

  if (!values.firstName.trim()) {
    errors.firstName = checkoutStrings.firstNameRequired;
  }

  if (!values.lastName.trim()) {
    errors.lastName = checkoutStrings.lastNameRequired;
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

function serverErrorMessage(code: string): string {
  switch (code) {
    case "redeem_threshold_not_met":
      return "ยอดสินค้าไม่รวมสินค้าแลกซื้อยังไม่ถึงเกณฑ์ กรุณานำสินค้าแลกซื้อออกหรือเพิ่มสินค้า";
    case "empty_cart":
      return "ตะกร้าว่างเปล่า";
    case "invalid_input":
      return "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง";
    case "payment_failed":
      return "ชำระเงินไม่สำเร็จ กรุณาตรวจสอบข้อมูลหรือเลือกวิธีชำระอื่น";
    case "woocommerce_rest_product_out_of_stock":
    case "woocommerce_rest_product_partially_out_of_stock":
      return "สินค้าบางรายการหมดสต็อก กรุณากลับไปแก้ไขตะกร้า";
    default:
      return "ไม่สามารถสั่งซื้อได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง";
  }
}

export function CheckoutView({
  cart,
  omisePublicKey,
  paymentFailed = false,
}: {
  cart: Cart;
  omisePublicKey?: string;
  paymentFailed?: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [pending, setPending] = useState(false);
  const [serverError, setServerError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>(
    omisePublicKey ? "card" : "bankTransfer",
  );
  const [card, setCard] = useState<CardInput>(EMPTY_CARD);
  const [cardErrors, setCardErrors] = useState<CardErrors>({});
  const [selectedBank, setSelectedBank] = useState<MobileBankingBank | "">("");
  const [bankError, setBankError] = useState("");

  const availablePaymentMethods: PaymentMethodOption[] = omisePublicKey
    ? [...PAYMENT_METHODS, ...OMISE_PAYMENT_METHODS]
    : PAYMENT_METHODS;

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

  function selectBank(bank: MobileBankingBank) {
    setSelectedBank(bank);
    setBankError("");
    setServerError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validate(values);
    setErrors(nextErrors);

    const firstInvalid = FIELD_ORDER.find((field) => nextErrors[field]);

    if (firstInvalid) {
      window.requestAnimationFrame(() => {
        document.getElementById(FIELD_IDS[firstInvalid])?.focus();
      });
      return;
    }

    let omiseToken: string | undefined;
    let bank: MobileBankingBank | undefined;

    if (paymentMethod === "card") {
      const nextCardErrors = validateCard(card);
      setCardErrors(nextCardErrors);

      if (Object.keys(nextCardErrors).length > 0) {
        return;
      }
    }

    if (paymentMethod === "mobileBanking") {
      if (!selectedBank) {
        setBankError(checkoutStrings.bankRequired);
        return;
      }

      bank = selectedBank;
    }

    setPending(true);
    setServerError("");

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

    const result = await placeOrder({
      email: values.email,
      phone: values.phone,
      first_name: values.firstName,
      last_name: values.lastName,
      address_1: values.address,
      address_2: values.subdistrict,
      city: values.district,
      state: values.province,
      postcode: values.postcode,
      payment_method: PAYMENT_METHOD_CODES[paymentMethod],
      customer_note: values.notes,
      ...(omiseToken ? { omise_token: omiseToken } : {}),
      ...(bank ? { bank } : {}),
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

      router.push(`/checkout/success/?order=${result.orderId}&pm=${result.paymentMethod}`);
      return;
    }

    setServerError(serverErrorMessage(result.code));
    setPending(false);
  }

  return (
    <main className="container-home">
      <h1 className="pt-[60px] pb-[60px] text-center font-head text-[28px] font-semibold text-navy">
        {checkoutStrings.title}
      </h1>

      <div className="grid gap-10 lg:grid-cols-[1fr_420px] lg:items-start">
        <form id="checkout-form" noValidate onSubmit={handleSubmit} className="space-y-8">
          {paymentFailed && (
            <div role="alert" className="rounded-pill border border-border bg-page px-4 py-3 text-sm text-body">
              ชำระเงินไม่สำเร็จ ตะกร้าของคุณยังอยู่ กรุณาลองใหม่อีกครั้งหรือเลือกวิธีชำระอื่น
            </div>
          )}

          {serverError && (
            <div role="alert" className="rounded-pill border border-border bg-page px-4 py-3 text-sm text-body">
              {serverError}
            </div>
          )}

          <fieldset>
            <legend className="sr-only">{checkoutStrings.contactSection}</legend>
            <h2 className="font-head text-xl text-navy">{checkoutStrings.contactSection}</h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="checkout-email" className="mb-2 block text-sm text-body">
                  {checkoutStrings.emailLabel}
                </label>
                <input
                  id="checkout-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={values.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  placeholder={checkoutStrings.emailPlaceholder}
                  aria-required="true"
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={errors.email ? "checkout-email-error" : undefined}
                  className={inputClass}
                />
                {errors.email && (
                  <p id="checkout-email-error" className="mt-1 text-sm text-sale">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-phone" className="mb-2 block text-sm text-body">
                  {checkoutStrings.phoneLabel}
                </label>
                <input
                  id="checkout-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  value={values.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  placeholder={checkoutStrings.phonePlaceholder}
                  aria-required="true"
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={errors.phone ? "checkout-phone-error" : undefined}
                  className={inputClass}
                />
                {errors.phone && (
                  <p id="checkout-phone-error" className="mt-1 text-sm text-sale">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="sr-only">{checkoutStrings.shippingSection}</legend>
            <h2 className="font-head text-xl text-navy">{checkoutStrings.shippingSection}</h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="checkout-first-name" className="mb-2 block text-sm text-body">
                  {checkoutStrings.firstNameLabel}
                </label>
                <input
                  id="checkout-first-name"
                  name="firstName"
                  type="text"
                  autoComplete="given-name"
                  value={values.firstName}
                  onChange={(event) => updateField("firstName", event.target.value)}
                  aria-required="true"
                  aria-invalid={errors.firstName ? true : undefined}
                  aria-describedby={errors.firstName ? "checkout-first-name-error" : undefined}
                  className={inputClass}
                />
                {errors.firstName && (
                  <p id="checkout-first-name-error" className="mt-1 text-sm text-sale">
                    {errors.firstName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-last-name" className="mb-2 block text-sm text-body">
                  {checkoutStrings.lastNameLabel}
                </label>
                <input
                  id="checkout-last-name"
                  name="lastName"
                  type="text"
                  autoComplete="family-name"
                  value={values.lastName}
                  onChange={(event) => updateField("lastName", event.target.value)}
                  aria-required="true"
                  aria-invalid={errors.lastName ? true : undefined}
                  aria-describedby={errors.lastName ? "checkout-last-name-error" : undefined}
                  className={inputClass}
                />
                {errors.lastName && (
                  <p id="checkout-last-name-error" className="mt-1 text-sm text-sale">
                    {errors.lastName}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="checkout-address" className="mb-2 block text-sm text-body">
                  {checkoutStrings.addressLabel}
                </label>
                <input
                  id="checkout-address"
                  name="address"
                  type="text"
                  autoComplete="street-address"
                  value={values.address}
                  onChange={(event) => updateField("address", event.target.value)}
                  aria-required="true"
                  aria-invalid={errors.address ? true : undefined}
                  aria-describedby={errors.address ? "checkout-address-error" : undefined}
                  className={inputClass}
                />
                {errors.address && (
                  <p id="checkout-address-error" className="mt-1 text-sm text-sale">
                    {errors.address}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-subdistrict" className="mb-2 block text-sm text-body">
                  {checkoutStrings.subdistrictLabel}
                </label>
                <input
                  id="checkout-subdistrict"
                  name="subdistrict"
                  type="text"
                  autoComplete="address-level3"
                  value={values.subdistrict}
                  onChange={(event) => updateField("subdistrict", event.target.value)}
                  aria-required="true"
                  aria-invalid={errors.subdistrict ? true : undefined}
                  aria-describedby={errors.subdistrict ? "checkout-subdistrict-error" : undefined}
                  className={inputClass}
                />
                {errors.subdistrict && (
                  <p id="checkout-subdistrict-error" className="mt-1 text-sm text-sale">
                    {errors.subdistrict}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-district" className="mb-2 block text-sm text-body">
                  {checkoutStrings.districtLabel}
                </label>
                <input
                  id="checkout-district"
                  name="district"
                  type="text"
                  autoComplete="address-level2"
                  value={values.district}
                  onChange={(event) => updateField("district", event.target.value)}
                  aria-required="true"
                  aria-invalid={errors.district ? true : undefined}
                  aria-describedby={errors.district ? "checkout-district-error" : undefined}
                  className={inputClass}
                />
                {errors.district && (
                  <p id="checkout-district-error" className="mt-1 text-sm text-sale">
                    {errors.district}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-province" className="mb-2 block text-sm text-body">
                  {checkoutStrings.provinceLabel}
                </label>
                <div className="relative">
                  <select
                    id="checkout-province"
                    name="province"
                    autoComplete="address-level1"
                    value={values.province}
                    onChange={(event) => updateField("province", event.target.value)}
                    aria-required="true"
                    aria-invalid={errors.province ? true : undefined}
                    aria-describedby={errors.province ? "checkout-province-error" : undefined}
                    className={`${inputClass} appearance-none pr-12`}
                  >
                    <option value="">เลือกจังหวัด</option>
                    {TH_PROVINCES.map((province) => (
                      <option key={province.code} value={province.code}>
                        {province.name}
                      </option>
                    ))}
                  </select>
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

              <div>
                <label htmlFor="checkout-postcode" className="mb-2 block text-sm text-body">
                  {checkoutStrings.postcodeLabel}
                </label>
                <input
                  id="checkout-postcode"
                  name="postcode"
                  type="text"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  maxLength={5}
                  value={values.postcode}
                  onChange={(event) => updateField("postcode", event.target.value)}
                  aria-required="true"
                  aria-invalid={errors.postcode ? true : undefined}
                  aria-describedby={errors.postcode ? "checkout-postcode-error" : undefined}
                  className={inputClass}
                />
                {errors.postcode && (
                  <p id="checkout-postcode-error" className="mt-1 text-sm text-sale">
                    {errors.postcode}
                  </p>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset>
            <legend className="sr-only">{checkoutStrings.shippingMethodSection}</legend>
            <h2 className="font-head text-xl text-navy">{checkoutStrings.shippingMethodSection}</h2>

            <div className="mt-4">
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-pill border border-border bg-white px-5 py-4 text-navy focus-within:ring-2 focus-within:ring-navy/40">
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="shippingMethod"
                    value={SHIPPING_METHOD.id}
                    defaultChecked
                    className="h-4 w-4 accent-navy"
                  />
                  <span className="text-base font-semibold">{SHIPPING_METHOD.label}</span>
                </span>
                <span className="text-sm font-semibold text-navy">{SHIPPING_METHOD.price}</span>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend className="sr-only">{checkoutStrings.paymentMethodSection}</legend>
            <h2 className="font-head text-xl text-navy">{checkoutStrings.paymentMethodSection}</h2>

            <div className="mt-4 space-y-3">
              {availablePaymentMethods.map((method) => (
                <div key={method.id}>
                  <label
                    className={`flex cursor-pointer items-center gap-3 rounded-pill border px-5 py-4 focus-within:ring-2 focus-within:ring-navy/40 ${
                      paymentMethod === method.id ? "border-navy bg-sky-soft" : "border-border bg-white"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method.id}
                      checked={paymentMethod === method.id}
                      onChange={() => setPaymentMethod(method.id)}
                      className="h-4 w-4 accent-navy"
                    />
                    <span className="text-base font-semibold text-navy">{method.label}</span>
                  </label>

                  {paymentMethod === method.id && (
                    <p className="mt-2 text-sm text-body">{method.description}</p>
                  )}

                  {paymentMethod === method.id && method.id === "card" && (
                    <div className="mt-4">
                      <OmiseCardFields value={card} errors={cardErrors} onChange={updateCardField} />
                    </div>
                  )}

                  {paymentMethod === method.id && method.id === "mobileBanking" && (
                    <div
                      className="mt-4 space-y-2"
                      role="radiogroup"
                      aria-label={checkoutStrings.bankSelectionLabel}
                      aria-invalid={bankError ? true : undefined}
                      aria-describedby={bankError ? "checkout-mobile-bank-error" : undefined}
                    >
                      {MOBILE_BANKING_BANKS.map((bankOption) => (
                        <label
                          key={bankOption.id}
                          className={`flex cursor-pointer items-center gap-3 rounded-pill border px-5 py-4 focus-within:ring-2 focus-within:ring-navy/40 ${
                            selectedBank === bankOption.id
                              ? "border-navy bg-sky-soft"
                              : "border-border bg-white"
                          }`}
                        >
                          <input
                            type="radio"
                            name="mobileBankingBank"
                            value={bankOption.id}
                            checked={selectedBank === bankOption.id}
                            onChange={() => selectBank(bankOption.id)}
                            className="h-4 w-4 accent-navy"
                          />
                          <span className="text-sm font-semibold text-navy">{bankOption.label}</span>
                        </label>
                      ))}

                      {bankError && (
                        <p id="checkout-mobile-bank-error" className="mt-1 text-sm text-sale">
                          {bankError}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="sr-only">{checkoutStrings.notesSection}</legend>
            <h2 className="font-head text-xl text-navy">{checkoutStrings.notesSection}</h2>

            <div className="mt-4">
              <label htmlFor="checkout-notes" className="mb-2 block text-sm text-body">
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
          </fieldset>
        </form>

        <aside className="rounded-[20px] border border-border bg-white p-6 lg:sticky lg:top-[90px]">
          <h2 className="font-head text-xl text-navy">{checkoutStrings.summaryHeading}</h2>

          <ul className="mt-4 space-y-4">
            {cart.items.map((item) => {
              const name = decodeHtmlEntities(item.name);

              return (
                <li key={item.key} className="grid grid-cols-[56px_minmax(0,1fr)_auto] gap-3">
                  <img
                    src={item.image?.src ?? PLACEHOLDER}
                    alt={item.image?.alt && item.image.alt !== name ? item.image.alt : ""}
                    width={56}
                    height={56}
                    loading="lazy"
                    className="h-14 w-14 object-contain"
                  />

                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-semibold leading-[1.4] text-navy">
                      {name}
                    </p>
                    <p className="mt-1 text-sm text-body">x {item.quantity}</p>
                  </div>

                  <p className="text-sm font-semibold text-navy">{formatMoney(item.lineTotal)}</p>
                </li>
              );
            })}
          </ul>

          <div className="mt-5 space-y-3 border-t border-border pt-4 text-sm text-body">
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
              <span>{checkoutStrings.free}</span>
            </div>
          </div>

          <div className="mt-4 flex justify-between gap-3 border-t border-border pt-4 text-xl font-semibold text-navy">
            <span>{checkoutStrings.total}</span>
            <span>{formatMoney(cart.totals.total)}</span>
          </div>

          <button
            type="submit"
            form="checkout-form"
            disabled={pending}
            className="mt-5 inline-flex h-[50px] w-full items-center justify-center rounded-pill bg-navy px-6 text-base font-semibold text-white focus-visible:ring-2 focus-visible:ring-navy/40 focus-visible:ring-offset-2"
          >
            {pending ? checkoutStrings.submitting : checkoutStrings.submit}
          </button>

          <Link
            href="/cart/"
            className="mt-3 inline-flex w-full items-center justify-center rounded-pill text-sm text-body hover:text-navy focus-visible:ring-2 focus-visible:ring-navy/40"
          >
            {checkoutStrings.editCart}
          </Link>
        </aside>
      </div>
    </main>
  );
}
