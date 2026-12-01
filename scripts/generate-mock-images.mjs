// Writes the mock catalogue images into public/mock. Deterministic: no dates, no randomness.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "mock");
const NS = "http://www.w3.org/2000/svg";
const COUNT = 30;

const productSvg = (n) => {
  const label = String(n).padStart(3, "0");
  const hue = (n * 37) % 360;
  return `<svg xmlns="${NS}" width="600" height="600" viewBox="0 0 600 600">
  <rect width="600" height="600" fill="hsl(${hue}, 45%, 92%)"/>
  <text x="300" y="300" font-family="sans-serif" font-size="160" font-weight="700" fill="hsl(${hue}, 35%, 45%)" text-anchor="middle" dominant-baseline="central">${label}</text>
</svg>
`;
};

const placeholderSvg = `<svg xmlns="${NS}" width="600" height="600" viewBox="0 0 600 600">
  <rect width="600" height="600" fill="#e5e7eb"/>
  <g fill="none" stroke="#9ca3af" stroke-width="16" stroke-linecap="round" stroke-linejoin="round">
    <rect x="180" y="200" width="240" height="200" rx="20"/>
    <circle cx="250" cy="260" r="20"/>
    <path d="M190 380l80-80 50 50 40-40 50 50"/>
  </g>
</svg>
`;

mkdirSync(join(root, "products"), { recursive: true });
for (let n = 1; n <= COUNT; n++) {
  writeFileSync(join(root, "products", `sample-${String(n).padStart(3, "0")}.svg`), productSvg(n));
}
writeFileSync(join(root, "placeholder.svg"), placeholderSvg);
