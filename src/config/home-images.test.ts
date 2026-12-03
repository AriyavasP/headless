import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import images from "./home-images.json";

const dir = join(process.cwd(), "public/home");
const sizeOf = (file: string) => statSync(join(dir, file)).size;
const ALLOWED_HOSTS = ["1577shop.co.th", "cdn.1577shop.co.th"];

describe("home image manifest", () => {
  it("lists 3 hero, 4 banner and 3 tile images with unique kebab-case names", () => {
    const files = images.map((i) => i.file);
    expect(new Set(files).size).toBe(files.length);
    for (const file of files) expect(file).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*\.(webp|jpg|png)$/);
    expect(files.filter((f) => f.startsWith("hero-"))).toHaveLength(3);
    const banners = files.filter((f) => f.startsWith("banner-")).length;
    expect(banners).toBe(4);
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

  it("lists the seven banner files with their live upload sources", () => {
    const expected: [string, string][] = [
      ["hero-1.webp", "2026/10/15xparn.webp"],
      ["hero-2.webp", "2026/10/3011002600001.webp"],
      ["banner-1.webp", "2026/09/Banner15771_0.webp"],
      ["banner-3.webp", "2026/09/imageM20-2_0.webp"],
      ["banner-4.webp", "2026/08/pmbanner.webp"],
      ["hero-3.webp", "2026/10/1-1-web-4.webp"],
      ["banner-5.webp", "2026/11/banner-laura.webp"],
    ];
    const sourceOf = new Map(images.map((i) => [i.file, i.source]));
    for (const [file, suffix] of expected) {
      expect(sourceOf.has(file), file).toBe(true);
      expect(existsSync(join(dir, file)), file).toBe(true);
      expect(sourceOf.get(file)?.endsWith(suffix), file).toBe(true);
    }
  });
});
