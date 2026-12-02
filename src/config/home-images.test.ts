import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import images from "./home-images.json";

const dir = join(process.cwd(), "public/home");
const sizeOf = (file: string) => statSync(join(dir, file)).size;
const ALLOWED_HOSTS = ["1577shop.co.th", "cdn.1577shop.co.th"];

describe("home image manifest", () => {
  it("lists 3 hero, 4-6 banner and 3 tile images with unique kebab-case names", () => {
    const files = images.map((i) => i.file);
    expect(new Set(files).size).toBe(files.length);
    for (const file of files) expect(file).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*\.(webp|jpg|png)$/);
    expect(files.filter((f) => f.startsWith("hero-"))).toHaveLength(3);
    const banners = files.filter((f) => f.startsWith("banner-")).length;
    expect(banners).toBeGreaterThanOrEqual(4);
    expect(banners).toBeLessThanOrEqual(6);
    expect(files.filter((f) => f.startsWith("tile-"))).toHaveLength(3);
  });

  it("names an existing file and a live-site upload URL per entry", () => {
    for (const { file, source } of images) {
      expect(existsSync(join(dir, file)), file).toBe(true);
      const url = new URL(source);
      expect(url.protocol).toBe("https:");
      expect(ALLOWED_HOSTS).toContain(url.hostname);
      expect(url.pathname.startsWith("/wp-content/uploads/")).toBe(true);
      expect(source).not.toContain("/wp-json/");
    }
  });

  it("leaves no raster file outside the manifest", () => {
    const listed = new Set(images.map((i) => i.file));
    const onDisk = readdirSync(dir).filter((f) => !f.endsWith(".svg"));
    expect(onDisk.filter((f) => !listed.has(f))).toEqual([]);
  });

  it("keeps each file at most 300 KB", () => {
    for (const { file } of images) {
      expect(sizeOf(file), file).toBeLessThanOrEqual(300 * 1024);
    }
  });
});
