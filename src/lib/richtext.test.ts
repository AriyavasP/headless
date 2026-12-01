import { describe, expect, it } from "vitest";
import { needsShowMore, plainTextLength } from "./richtext";

describe("needsShowMore", () => {
  it("is false at 200 characters and true at 201", () => {
    expect(needsShowMore("a".repeat(200))).toBe(false);
    expect(needsShowMore("a".repeat(201))).toBe(true);
  });
});

describe("plainTextLength", () => {
  it("does not count tags", () => {
    expect(plainTextLength("<p>ab<strong>cd</strong></p>")).toBe(4);
  });
  it("counts an entity as one space", () => {
    expect(plainTextLength("a&nbsp;b")).toBe(3);
    expect(plainTextLength("&amp;")).toBe(0);
  });
  it("returns 0 for an empty string", () => {
    expect(plainTextLength("")).toBe(0);
  });
  it("counts Thai text by code points", () => {
    expect(plainTextLength("<p>สวัสดี</p>")).toBe(6);
    expect(plainTextLength("😀😀")).toBe(2);
  });
});
