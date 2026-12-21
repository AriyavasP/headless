import { describe, expect, it } from "vitest";
import { joinFullName, splitFullName } from "./full-name";

describe("splitFullName", () => {
  it("splits the first token and joins the remaining tokens as the last name", () => {
    expect(splitFullName("  Somchai   Jaidee  ")).toEqual({
      firstName: "Somchai",
      lastName: "Jaidee",
    });
    expect(splitFullName("Somchai  Jaidee  Wong")).toEqual({
      firstName: "Somchai",
      lastName: "Jaidee Wong",
    });
  });

  it("returns null when there are fewer than two tokens", () => {
    expect(splitFullName("")).toBeNull();
    expect(splitFullName("   ")).toBeNull();
    expect(splitFullName("Somchai")).toBeNull();
  });

  it("returns null when either part is longer than 100 characters", () => {
    expect(splitFullName(`${"a".repeat(101)} b`)).toBeNull();
    expect(splitFullName(`a ${"b".repeat(101)}`)).toBeNull();
    expect(splitFullName(`${"a".repeat(100)} ${"b".repeat(100)}`)).toEqual({
      firstName: "a".repeat(100),
      lastName: "b".repeat(100),
    });
  });
});

describe("joinFullName", () => {
  it("joins trimmed first and last names", () => {
    expect(joinFullName(" Somchai ", " Jaidee ")).toBe("Somchai Jaidee");
    expect(joinFullName("Somchai", "")).toBe("Somchai");
  });
});
