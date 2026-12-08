import { describe, expect, it } from "vitest";
import { formatPostDate } from "./formatDate";

describe("formatPostDate", () => {
  it("formats an ISO date as dd/mm/yyyy", () => {
    expect(formatPostDate("2024-03-05T10:20:30Z")).toBe("05/03/2024");
  });

  it("returns an empty string for an invalid date", () => {
    expect(formatPostDate("not-a-date")).toBe("");
  });
});
