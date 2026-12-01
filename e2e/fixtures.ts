import { test as base, expect } from "@playwright/test";

// Host guard: every request must go to the app's own host. Foreign requests are
// aborted, recorded, and fail the test in teardown.
export function hostViolations(urls: string[], appHost: string): string[] {
  return urls.filter((url) => new URL(url).host !== appHost);
}

export const test = base.extend<{ hostGuard: void }>({
  hostGuard: [
    async ({ page, baseURL }, use) => {
      const appHost = new URL(baseURL ?? "http://localhost:3100").host;
      const foreign: string[] = [];

      await page.route("**/*", (route) => {
        const url = route.request().url();
        if (hostViolations([url], appHost).length === 0) {
          return route.continue();
        }
        foreign.push(url);
        return route.abort();
      });

      await use();

      expect(foreign, `requests to other hosts:\n${foreign.join("\n")}`).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
