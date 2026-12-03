// Dev-only: downloads the home page hero, banner and tile images listed in
// src/config/home-images.json into public/home/. Run by hand once, commit the files.
// Never runs in build, test or runtime. Usage: node scripts/fetch-home-images.mjs [--force]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(
  readFileSync(join(root, "src/config/home-images.json"), "utf8"),
);
const outDir = join(root, "public/home");
const force = process.argv.includes("--force");

// The live site serves its uploads from the cdn host.
const ALLOWED_HOSTS = new Set(["1577shop.co.th", "cdn.1577shop.co.th"]);
const ALLOWED_PATH = "/wp-content/uploads/";
const MAX_BYTES = 300 * 1024;

async function fetchOne({ file, source }) {
  const target = join(outDir, file);
  if (existsSync(target) && !force) return `skip  ${file}`;

  const url = new URL(source);
  if (
    url.protocol !== "https:" ||
    !ALLOWED_HOSTS.has(url.hostname) ||
    !url.pathname.startsWith(ALLOWED_PATH)
  ) {
    throw new Error(`refused ${source}`);
  }

  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    // A redirect could leave the host allow-list, so any redirect is an error.
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (res.status !== 200) throw new Error(`status ${res.status} for ${source}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) throw new Error(`content-type "${type}" for ${source}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error(`${bytes.length} bytes is over 300 KB for ${source}`);

  writeFileSync(target, bytes);
  return `fetch ${file} ${bytes.length} bytes`;
}

mkdirSync(outDir, { recursive: true });
let failed = false;
for (const entry of manifest) {
  try {
    console.log(await fetchOne(entry));
  } catch (err) {
    failed = true;
    console.error(`FAIL  ${entry.file}: ${err.message}`);
  }
}
process.exit(failed ? 1 : 0);
