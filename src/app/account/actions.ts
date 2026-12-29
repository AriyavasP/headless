"use server";

import { revalidatePath } from "next/cache";
import { readSessionToken } from "@/lib/auth/auth-session";
import {
  saveAddress,
  saveProfile,
  claimMemberCoupon,
  type Address,
  type Profile,
} from "@/lib/auth/account-backend";

function thaiErrorMessage(code: string): string {
  switch (code) {
    case "invalid":
      return "กรุณากรอกข้อมูลให้ถูกต้อง";
    case "wrong_password":
      return "รหัสผ่านปัจจุบันไม่ถูกต้อง";
    case "email_taken":
      return "อีเมลนี้ถูกใช้งานแล้ว";
    case "unauthorized":
      return "กรุณาเข้าสู่ระบบใหม่";
    default:
      return "ไม่สามารถบันทึกได้ในขณะนี้";
  }
}

export async function saveAddressAction(
  kind: "billing" | "shipping",
  input: {
    firstName: string;
    lastName: string;
    address1: string;
    address2: string;
    district: string;
    province: string;
    postcode: string;
    phone: string;
    email: string;
  },
): Promise<{ ok: true } | { ok: false; message: string; field?: string }> {
  const token = await readSessionToken();
  if (!token) {
    return { ok: false, message: "กรุณาเข้าสู่ระบบใหม่" };
  }

  if (kind !== "billing" && kind !== "shipping") {
    return { ok: false, message: thaiErrorMessage("invalid") };
  }

  const address: Address = {
    first_name: input.firstName,
    last_name: input.lastName,
    address_1: input.address1,
    address_2: input.address2,
    city: input.district,
    state: input.province,
    postcode: input.postcode,
    phone: input.phone,
    email: input.email,
  };

  const result = await saveAddress(token, kind, address);
  if (!result.ok) {
    return {
      ok: false,
      message: thaiErrorMessage(result.code),
      field: result.field,
    };
  }

  revalidatePath("/account/addresses");
  return { ok: true };
}

export async function saveProfileAction(
  input: {
    firstName: string;
    lastName: string;
    displayName: string;
    email: string;
    birthDate: string | null;
    currentPassword?: string;
    newPassword?: string;
  },
): Promise<{ ok: true } | { ok: false; message: string; field?: string }> {
  const token = await readSessionToken();
  if (!token) {
    return { ok: false, message: "กรุณาเข้าสู่ระบบใหม่" };
  }

  const profile: Profile & { current_password?: string; new_password?: string } = {
    first_name: input.firstName,
    last_name: input.lastName,
    display_name: input.displayName,
    email: input.email,
    birth_date: input.birthDate,
  };
  if (input.newPassword) {
    profile.current_password = input.currentPassword;
    profile.new_password = input.newPassword;
  }

  const result = await saveProfile(token, profile);
  if (!result.ok) {
    return {
      ok: false,
      message: result.field === "birth_date" ? "วันเกิดไม่ถูกต้อง" : thaiErrorMessage(result.code),
      field: result.field,
    };
  }

  revalidatePath("/account/details");
  return { ok: true };
}

export async function claimCoupon(type: "newuser" | "birthday"): Promise<{ ok: boolean }> {
  if (type !== "newuser" && type !== "birthday") {
    return { ok: false };
  }
  const token = await readSessionToken();
  if (!token) return { ok: false };
  const result = await claimMemberCoupon(token, type);
  if (!result.ok) return { ok: false };
  revalidatePath("/account/coupons/");
  return { ok: result.data.claimed === true };
}
