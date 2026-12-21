import { describe, expect, it } from "vitest";
import { shouldSyncOnNavigation } from "./sync-paths";

describe("shouldSyncOnNavigation", () => {
  it("returns true on first mount", () => {
    expect(shouldSyncOnNavigation(undefined, "/account/wishlist")).toBe(true);
  });

  it("returns true after a sign-in path for any destination", () => {
    expect(shouldSyncOnNavigation("/login", "/account/wishlist")).toBe(true);
    expect(shouldSyncOnNavigation("/register", "/account/wishlist")).toBe(true);
    expect(shouldSyncOnNavigation("/auth/callback", "/account/orders")).toBe(true);
  });

  it("returns false for navigation within the account area", () => {
    expect(shouldSyncOnNavigation("/account/orders", "/account/wishlist")).toBe(false);
  });

  it("returns true when leaving the account area", () => {
    expect(shouldSyncOnNavigation("/account/wishlist", "/")).toBe(true);
    expect(shouldSyncOnNavigation("/account", "/products/")).toBe(true);
  });

  it("returns false for other navigations", () => {
    expect(shouldSyncOnNavigation("/products/", "/account/wishlist")).toBe(false);
    expect(shouldSyncOnNavigation("/", "/wishlist")).toBe(false);
  });

  it("handles a null pathname without throwing", () => {
    expect(() => shouldSyncOnNavigation(null, null)).not.toThrow();
    expect(() => shouldSyncOnNavigation("/login", null)).not.toThrow();
    expect(() => shouldSyncOnNavigation("/account", null)).not.toThrow();
    expect(() => shouldSyncOnNavigation("/account/orders", null)).not.toThrow();
    expect(shouldSyncOnNavigation("/login", null)).toBe(true);
    expect(shouldSyncOnNavigation("/account", null)).toBe(true);
    expect(shouldSyncOnNavigation("/account/orders", null)).toBe(true);
    expect(shouldSyncOnNavigation("/products", null)).toBe(false);
  });
});
