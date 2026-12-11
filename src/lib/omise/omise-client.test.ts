import { describe, expect, it } from "vitest";
import {
  isExpired,
  luhnValid,
  normalizeCardNumber,
  parseExpiry,
  validateCard,
  type CardInput,
} from "./omise-client";

const VALID_CARD: CardInput = {
  name: "Somchai Prasert",
  number: "4242 4242 4242 4242",
  expiry: "12/99",
  cvc: "123",
};

describe("normalizeCardNumber", () => {
  it("keeps digits only", () => {
    expect(normalizeCardNumber("4242 4242-4242 4242")).toBe("4242424242424242");
  });
});

describe("luhnValid", () => {
  it("accepts a valid card number", () => {
    expect(luhnValid("4242424242424242")).toBe(true);
  });

  it("rejects an invalid card number", () => {
    expect(luhnValid("4242424242424241")).toBe(false);
  });
});

describe("parseExpiry", () => {
  it("parses supported formats", () => {
    expect(parseExpiry("12/34")).toEqual({ month: 12, year: 2034 });
    expect(parseExpiry("12 / 34")).toEqual({ month: 12, year: 2034 });
    expect(parseExpiry("1234")).toEqual({ month: 12, year: 2034 });
    expect(parseExpiry("12/2034")).toEqual({ month: 12, year: 2034 });
  });

  it("rejects invalid values", () => {
    expect(parseExpiry("13/34")).toBeNull();
    expect(parseExpiry("00/34")).toBeNull();
    expect(parseExpiry("not-a-date")).toBeNull();
  });
});

describe("isExpired", () => {
  const now = new Date(2026, 11, 11);

  it("keeps the current month valid", () => {
    expect(isExpired(12, 2026, now)).toBe(false);
  });

  it("rejects previous months and years", () => {
    expect(isExpired(11, 2026, now)).toBe(true);
    expect(isExpired(12, 2025, now)).toBe(true);
  });

  it("accepts future dates", () => {
    expect(isExpired(1, 2027, now)).toBe(false);
  });
});

describe("validateCard", () => {
  it("returns no errors for a valid card", () => {
    expect(validateCard(VALID_CARD)).toEqual({});
  });

  it("returns field errors for invalid values", () => {
    const errors = validateCard({
      name: "",
      number: "4242424242424241",
      expiry: "13/34",
      cvc: "12",
    });

    expect(errors.name).toBeTruthy();
    expect(errors.number).toBeTruthy();
    expect(errors.expiry).toBeTruthy();
    expect(errors.cvc).toBeTruthy();
  });

  it("rejects an expired card and an overlong name", () => {
    const errors = validateCard({
      ...VALID_CARD,
      name: "a".repeat(101),
      expiry: "01/00",
    });

    expect(errors.name).toBeTruthy();
    expect(errors.expiry).toBeTruthy();
  });
});
