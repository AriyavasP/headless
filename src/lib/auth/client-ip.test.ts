import { beforeEach, describe, expect, it, vi } from "vitest";
import { headers } from "next/headers";
import { getClientIp } from "./client-ip";

vi.mock("next/headers", () => ({
  headers: vi.fn(),
}));

const headersMock = vi.mocked(headers);

function mockHeaders(values: Record<string, string>): void {
  headersMock.mockResolvedValue(
    new Headers(values) as unknown as Awaited<ReturnType<typeof headers>>,
  );
}

describe("getClientIp", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("prefers cf-connecting-ip when it is a valid IPv4 literal", async () => {
    mockHeaders({
      "cf-connecting-ip": "203.0.113.10",
      "x-forwarded-for": "198.51.100.1",
    });

    await expect(getClientIp()).resolves.toBe("203.0.113.10");
  });

  it("accepts a valid IPv6 literal from cf-connecting-ip", async () => {
    mockHeaders({
      "cf-connecting-ip": "2001:db8::1",
    });

    await expect(getClientIp()).resolves.toBe("2001:db8::1");
  });

  it("accepts an IPv4-mapped IPv6 literal", async () => {
    mockHeaders({
      "cf-connecting-ip": "::ffff:192.0.2.1",
    });

    await expect(getClientIp()).resolves.toBe("::ffff:192.0.2.1");
  });

  it("uses the first trimmed x-forwarded-for entry when cf-connecting-ip is absent", async () => {
    mockHeaders({
      "x-forwarded-for": " 203.0.113.5 , 10.0.0.1",
    });

    await expect(getClientIp()).resolves.toBe("203.0.113.5");
  });

  it("returns undefined when the selected cf-connecting-ip value is invalid", async () => {
    mockHeaders({
      "cf-connecting-ip": "999.1.1.1",
      "x-forwarded-for": "203.0.113.5",
    });

    await expect(getClientIp()).resolves.toBeUndefined();
  });

  it("returns undefined for an invalid x-forwarded-for value", async () => {
    mockHeaders({
      "x-forwarded-for": "not-an-ip",
    });

    await expect(getClientIp()).resolves.toBeUndefined();
  });

  it("returns undefined for an overlong value", async () => {
    mockHeaders({
      "cf-connecting-ip": "a".repeat(46),
    });

    await expect(getClientIp()).resolves.toBeUndefined();
  });

  it("returns undefined when no forwarding headers are present", async () => {
    mockHeaders({});

    await expect(getClientIp()).resolves.toBeUndefined();
  });
});
