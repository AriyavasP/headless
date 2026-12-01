import { describe, expect, it } from "vitest";
import { buildPageList, parsePageParam } from "./pagination";

describe("parsePageParam", () => {
  it("returns 1 when the param is absent", () => {
    expect(parsePageParam(undefined)).toBe(1);
  });

  it.each([
    ["1", 1],
    ["3", 3],
    ["12", 12],
  ])("parses %s", (raw, expected) => {
    expect(parsePageParam(raw)).toBe(expected);
  });

  it.each(["0", "-1", "abc", "1.5", "01", "", "+2", "99999999999999999999"])(
    "rejects %j",
    (raw) => {
      expect(parsePageParam(raw)).toBeNull();
    },
  );

  it("rejects repeated params", () => {
    expect(parsePageParam(["1", "2"])).toBeNull();
  });
});

describe("buildPageList", () => {
  it("lists every page when there are 7 or fewer", () => {
    expect(buildPageList(1, 3)).toEqual([1, 2, 3]);
    expect(buildPageList(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("gaps after the current window at the start", () => {
    expect(buildPageList(1, 10)).toEqual([1, 2, "gap", 10]);
  });

  it("gaps on both sides in the middle", () => {
    expect(buildPageList(5, 10)).toEqual([1, "gap", 4, 5, 6, "gap", 10]);
  });

  it("gaps before the window at the end", () => {
    expect(buildPageList(10, 10)).toEqual([1, "gap", 9, 10]);
  });

  it("does not insert a gap between adjacent entries", () => {
    expect(buildPageList(3, 10)).toEqual([1, 2, 3, 4, "gap", 10]);
  });
});
