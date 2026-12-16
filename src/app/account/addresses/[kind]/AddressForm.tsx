"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { thaiProvinces } from "@/lib/account/provinces";
import type { AddressDetail } from "@/lib/account/data";
import { saveAddressAction } from "@/app/account/actions";
import { ThaiAddressSuggest } from "@/components/address/ThaiAddressSuggest";
import type { ThaiAddress } from "@/lib/thai-address";

const input = "h-[50px] w-full rounded-pill border border-border bg-white px-5 text-[15px] text-navy outline-none focus:border-navy";
const label = "mb-2 block text-[15px] font-semibold text-navy";

export function AddressForm({ kind, detail }: { kind: "billing" | "shipping"; detail: AddressDetail }) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);

  const [address2, setAddress2] = useState(detail.address2);
  const [district, setDistrict] = useState(detail.district);
  const [province, setProvince] = useState(detail.province);
  const [postcode, setPostcode] = useState(detail.postcode);

  function handleAddressSelect(a: ThaiAddress) {
    setAddress2(a.subdistrict);
    setDistrict(a.district);
    setProvince(a.province);
    setPostcode(a.postcode);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(false);
    setMessage(null);

    const form = e.currentTarget;
    const formData = new FormData(form);
    const data = {
      firstName: String(formData.get("firstName") ?? ""),
      lastName: String(formData.get("lastName") ?? ""),
      address1: String(formData.get("address1") ?? ""),
      address2,
      district,
      province,
      postcode,
      phone: String(formData.get("phone") ?? ""),
      email: String(formData.get("email") ?? ""),
    };

    const result = await saveAddressAction(kind, data);
    if (result.ok) {
      setMessage("บันทึกข้อมูลแล้ว");
      setError(false);
    } else {
      setMessage(result.message);
      setError(true);
    }
    setPending(false);
  }

  return (
    <>
      <form onSubmit={onSubmit} className="flex flex-col gap-5">
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="firstName" className={label}>ชื่อจริง *</label>
            <input id="firstName" name="firstName" required defaultValue={detail.firstName} className={input} />
          </div>
          <div>
            <label htmlFor="lastName" className={label}>นามสกุล *</label>
            <input id="lastName" name="lastName" required defaultValue={detail.lastName} className={input} />
          </div>
        </div>
        <div>
          <label htmlFor="address1" className={label}>ที่อยู่ *</label>
          <input id="address1" name="address1" required defaultValue={detail.address1} className={input} />
        </div>
        <div>
          <label htmlFor="address2" className={label}>แขวง / ตำบล</label>
          <ThaiAddressSuggest
            field="subdistrict"
            value={address2}
            onSelect={handleAddressSelect}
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
                <input
                  id="address2"
                  name="address2"
                  value={address2}
                  onChange={(e) => {
                    onUserInput();
                    setAddress2(e.target.value);
                  }}
                  className={input}
                />
              </div>
            )}
          </ThaiAddressSuggest>
        </div>
        <div>
          <label htmlFor="district" className={label}>เขต / อำเภอ *</label>
          <ThaiAddressSuggest
            field="district"
            value={district}
            onSelect={handleAddressSelect}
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
                <input
                  id="district"
                  name="district"
                  required
                  value={district}
                  onChange={(e) => {
                    onUserInput();
                    setDistrict(e.target.value);
                  }}
                  className={input}
                />
              </div>
            )}
          </ThaiAddressSuggest>
        </div>
        <div>
          <label htmlFor="province" className={label}>จังหวัด *</label>
          <div className="relative">
            <select
              id="province"
              name="province"
              required
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className={`${input} appearance-none pr-12`}
            >
              {thaiProvinces.map((province) => (
                <option key={province} value={province}>{province}</option>
              ))}
            </select>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute top-1/2 right-5 -translate-y-1/2 text-dim"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </div>
        </div>
        <div>
          <label htmlFor="postcode" className={label}>รหัสไปรษณีย์ *</label>
          <ThaiAddressSuggest
            field="postcode"
            value={postcode}
            onSelect={handleAddressSelect}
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
                <input
                  id="postcode"
                  name="postcode"
                  required
                  inputMode="numeric"
                  pattern="\d{5}"
                  value={postcode}
                  onChange={(e) => {
                    onUserInput();
                    setPostcode(e.target.value);
                  }}
                  className={input}
                />
              </div>
            )}
          </ThaiAddressSuggest>
        </div>
        <div>
          <label htmlFor="phone" className={label}>โทรศัพท์ *</label>
          <input id="phone" name="phone" type="tel" required defaultValue={detail.phone} className={input} />
        </div>
        <div>
          <label htmlFor="email" className={label}>อีเมล *</label>
          <input id="email" name="email" type="email" required defaultValue={detail.email} className={input} />
        </div>
        {message && (
          <p role="status" className={error ? "text-sale" : "text-success"}>{message}</p>
        )}
        <div>
          <button
            type="submit"
            disabled={pending}
            className="h-[50px] rounded-pill bg-navy px-6 font-head text-[16px] font-semibold text-white disabled:opacity-50"
          >
            {pending ? "กำลังบันทึก..." : "บันทึกที่อยู่"}
          </button>
        </div>
      </form>
      <a href="/account/addresses/" className="mt-5 inline-block text-[15px] font-semibold text-navy underline">
        กลับไปที่อยู่
      </a>
    </>
  );
}
