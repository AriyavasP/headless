// Writes public/mock/placeholder.svg. Product photos come from scripts/fetch-mock-photos.mjs.
// Deterministic: no dates, no randomness.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "mock");
const NS = "http://www.w3.org/2000/svg";

const placeholderSvg = `<svg xmlns="${NS}" width="600" height="600" viewBox="0 0 600 600">
  <rect width="600" height="600" fill="#e5e7eb"/>
  <g fill="none" stroke="#9ca3af" stroke-width="16" stroke-linecap="round" stroke-linejoin="round">
    <rect x="180" y="200" width="240" height="200" rx="20"/>
    <circle cx="250" cy="260" r="20"/>
    <path d="M190 380l80-80 50 50 40-40 50 50"/>
  </g>
</svg>
`;

mkdirSync(root, { recursive: true });
writeFileSync(join(root, "placeholder.svg"), placeholderSvg);
