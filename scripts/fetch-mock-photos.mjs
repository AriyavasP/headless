// Dev-only: downloads the owner's product photos listed in
// src/lib/woocommerce/mock/photos.json into public/mock/products/.
// Never runs in build, test or runtime. Usage: node scripts/fetch-mock-photos.mjs [--force]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(
  readFileSync(join(root, "src/lib/woocommerce/mock/photos.json"), "utf8"),
);
const outDir = join(root, "public/mock/products");
const force = process.argv.includes("--force");

// The live site serves its uploads from the cdn host.
const ALLOWED_HOSTS = new Set(["1577shop.co.th", "cdn.1577shop.co.th"]);
const ALLOWED_PATH = "/wp-content/uploads/";
const MAX_BYTES = 200 * 1024;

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
  if (bytes.length > MAX_BYTES) throw new Error(`${bytes.length} bytes is over 200 KB for ${source}`);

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
