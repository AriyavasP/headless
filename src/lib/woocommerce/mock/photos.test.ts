import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import photos from "./photos.json";

const dir = join(process.cwd(), "public/mock/products");
const sizeOf = (file: string) => statSync(join(dir, file)).size;
const ALLOWED_HOSTS = ["1577shop.co.th", "cdn.1577shop.co.th"];

describe("mock photo manifest", () => {
  it("has 32 entries and no photo for position 4", () => {
    expect(photos).toHaveLength(32);
    const files = photos.map((p) => p.file);
    expect(new Set(files).size).toBe(32);
    expect(files.filter((f) => f.startsWith("sample-004"))).toEqual([]);
    expect(files).toEqual(
      expect.arrayContaining([
        "sample-005-2.webp",
        "sample-005-3.webp",
        "sample-005-4.webp",
      ]),
    );
  });

  it("names an existing raster file and a live-site upload URL per entry", () => {
    for (const { file, source } of photos) {
      expect(file).toMatch(/^sample-\d{3}(-\d)?\.(jpg|webp|png)$/);
      expect(existsSync(join(dir, file)), file).toBe(true);
      const url = new URL(source);
      expect(url.protocol).toBe("https:");
      expect(ALLOWED_HOSTS).toContain(url.hostname);
      expect(url.pathname.startsWith("/wp-content/uploads/")).toBe(true);
      expect(source).not.toContain("/wp-json/");
    }
  });

  it("leaves no raster photo outside the manifest", () => {
    const listed = new Set(photos.map((p) => p.file));
    const onDisk = readdirSync(dir).filter((f) => !f.endsWith(".svg"));
    expect(onDisk.filter((f) => !listed.has(f))).toEqual([]);
  });

  it("holds no svg in the products folder (placeholder.svg lives one level up)", () => {
    expect(readdirSync(dir).filter((f) => f.endsWith(".svg"))).toEqual([]);
  });

  it("keeps each file at most 200 KB and the folder at most 6 MB", () => {
    let total = 0;
    for (const { file } of photos) {
      expect(sizeOf(file), file).toBeLessThanOrEqual(200 * 1024);
      total += sizeOf(file);
    }
    expect(total).toBeLessThanOrEqual(6 * 1024 * 1024);
  });
});
