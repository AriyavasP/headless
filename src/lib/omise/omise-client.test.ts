import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

type FakeScript = {
  src: string;
  async: boolean;
  listeners: Map<string, Set<() => void>>;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
  remove: ReturnType<typeof vi.fn>;
  fire(type: string): void;
};

function createFakeScript(): FakeScript {
  const listeners = new Map<string, Set<() => void>>();

  return {
    src: "",
    async: false,
    listeners,
    addEventListener(type, listener) {
      const set = listeners.get(type) ?? new Set<() => void>();
      set.add(listener);
      listeners.set(type, set);
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener);
    },
    remove: vi.fn(),
    fire(type) {
      const handlers = listeners.get(type);
      if (!handlers) return;
      for (const handler of Array.from(handlers)) {
        handler();
      }
    },
  };
}

function installFakeDom() {
  const scripts: FakeScript[] = [];
  const removedScripts = new Set<FakeScript>();

  const documentFake = {
    querySelector(selector: string) {
      const match = /^script\[src="(.*)"\]$/.exec(selector);
      if (!match) return null;
      const src = match[1];
      return (
        scripts.find((script) => script.src === src && !removedScripts.has(script)) ?? null
      );
    },
    createElement: vi.fn(() => {
      const script = createFakeScript();
      script.remove = vi.fn(() => {
        removedScripts.add(script);
      });
      return script;
    }),
    head: {
      appendChild: vi.fn((script: FakeScript) => {
        scripts.push(script);
        return script;
      }),
    },
  };

  const windowFake = {
    Omise: undefined as unknown,
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };

  vi.stubGlobal("window", windowFake);
  vi.stubGlobal("document", documentFake);

  return { documentFake, scripts, windowFake };
}

describe("loadOmiseJs", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("resolves with window.Omise after load", async () => {
    const { loadOmiseJs } = await import("./omise-client");
    const { scripts, windowFake } = installFakeDom();
    const omise = { setPublicKey: vi.fn(), createToken: vi.fn() };

    const promise = loadOmiseJs();
    expect(scripts).toHaveLength(1);

    windowFake.Omise = omise;
    scripts[0].fire("load");

    await expect(promise).resolves.toBe(omise);
  });

  it("shares one promise and appends one script for concurrent calls", async () => {
    const { loadOmiseJs } = await import("./omise-client");
    const { scripts, windowFake } = installFakeDom();
    const omise = { setPublicKey: vi.fn(), createToken: vi.fn() };

    const first = loadOmiseJs();
    const second = loadOmiseJs();

    expect(first).toBe(second);
    expect(scripts).toHaveLength(1);

    windowFake.Omise = omise;
    scripts[0].fire("load");

    await expect(first).resolves.toBe(omise);
  });

  it("retries with a new script after an error event", async () => {
    const { loadOmiseJs } = await import("./omise-client");
    const { scripts, windowFake } = installFakeDom();
    const omise = { setPublicKey: vi.fn(), createToken: vi.fn() };

    const promise = loadOmiseJs();
    const firstScript = scripts[0];

    firstScript.fire("error");

    await expect(promise).rejects.toThrow("Unable to load Omise.js");
    expect(firstScript.remove).toHaveBeenCalledTimes(1);

    const retry = loadOmiseJs();
    expect(scripts).toHaveLength(2);
    const secondScript = scripts[1];
    expect(secondScript).not.toBe(firstScript);

    windowFake.Omise = omise;
    secondScript.fire("load");

    await expect(retry).resolves.toBe(omise);
  });

  it("retries with a new script after the 10s timeout", async () => {
    const { loadOmiseJs } = await import("./omise-client");
    const { scripts, windowFake } = installFakeDom();
    const omise = { setPublicKey: vi.fn(), createToken: vi.fn() };

    const promise = loadOmiseJs();
    const firstScript = scripts[0];

    vi.advanceTimersByTime(10_000);

    await expect(promise).rejects.toThrow("Omise.js load timed out");
    expect(firstScript.remove).toHaveBeenCalledTimes(1);

    const retry = loadOmiseJs();
    expect(scripts).toHaveLength(2);
    const secondScript = scripts[1];
    expect(secondScript).not.toBe(firstScript);

    windowFake.Omise = omise;
    secondScript.fire("load");

    await expect(retry).resolves.toBe(omise);
  });

  it("retries with a new script when load fires without window.Omise", async () => {
    const { loadOmiseJs } = await import("./omise-client");
    const { scripts, windowFake } = installFakeDom();
    const omise = { setPublicKey: vi.fn(), createToken: vi.fn() };

    const promise = loadOmiseJs();
    const firstScript = scripts[0];

    firstScript.fire("load");

    await expect(promise).rejects.toThrow("Omise.js loaded without the Omise global");
    expect(firstScript.remove).toHaveBeenCalledTimes(1);

    const retry = loadOmiseJs();
    expect(scripts).toHaveLength(2);
    const secondScript = scripts[1];
    expect(secondScript).not.toBe(firstScript);

    windowFake.Omise = omise;
    secondScript.fire("load");

    await expect(retry).resolves.toBe(omise);
  });

  it("resolves immediately when window.Omise is already set", async () => {
    const { loadOmiseJs } = await import("./omise-client");
    const { documentFake, scripts, windowFake } = installFakeDom();
    const omise = { setPublicKey: vi.fn(), createToken: vi.fn() };
    windowFake.Omise = omise;

    const promise = loadOmiseJs();

    await expect(promise).resolves.toBe(omise);
    expect(scripts).toHaveLength(0);
    expect(documentFake.createElement).not.toHaveBeenCalled();
  });

  it("rejects with a browser-only error when window is undefined", async () => {
    vi.stubGlobal("window", undefined);
    const { loadOmiseJs } = await import("./omise-client");

    const promise = loadOmiseJs();

    await expect(promise).rejects.toThrow("Omise.js can only be loaded in a browser");
  });
});
