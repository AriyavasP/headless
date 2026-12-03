import { describe, expect, it } from "vitest";
import { shouldAutoplayRun, useReducedMotion } from "@/components/useAutoplayPause";

describe("shouldAutoplayRun", () => {
  const flags = [false, true];
  for (const reducedMotion of flags) {
    for (const userPaused of flags) {
      for (const hovered of flags) {
        for (const focusInside of flags) {
          // only the all-false combination lets autoplay run
          const expected = !(reducedMotion || userPaused || hovered || focusInside);
          it(`reducedMotion=${reducedMotion} userPaused=${userPaused} hovered=${hovered} focusInside=${focusInside} → ${expected}`, () => {
            expect(shouldAutoplayRun({ reducedMotion, userPaused, hovered, focusInside })).toBe(expected);
          });
        }
      }
    }
  }
});

describe("useReducedMotion", () => {
  it("is exported", () => {
    expect(typeof useReducedMotion).toBe("function");
  });
});
