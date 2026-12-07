import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const srcDir = new URL("..", import.meta.url).pathname;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const isSource = (file: string) => /\.(ts|tsx)$/.test(file) && !/\.test\.(ts|tsx)$/.test(file);

const files = [
  ...walk(join(srcDir, "components")),
  ...readdirSync(join(srcDir, "app"))
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => join(srcDir, "app", name)),
].filter(isSource);

const forbidden: Record<string, RegExp> = {
  "radius-card token": /radius-card|rounded-card/,
  "fixed page width": /max-w-\[1280px\]|max-w-7xl/,
  shadow: /\bshadow-/,
  "letter spacing": /letter-spacing|\btracking-/,
  "outline removal": /\boutline-none\b/,
  "hex colour": /#[0-9a-fA-F]{3,8}\b/,
  "raw palette colour":
    /\b(bg|text|border|ring|fill|stroke)-(red|blue|gray|slate|zinc|neutral|stone|green|yellow|orange|amber|lime|emerald|teal|cyan|sky-\d|indigo|violet|purple|fuchsia|pink|rose)-\d/,
};

// Owner ruling 2026-12-07: the sticky header copies the live site's shadow once it floats over the page.
const allowed: Record<string, { file: string; line: string }> = {
  shadow: { file: "components/shell/StickyHeader.tsx", line: "shadow-[5px_0_30px_rgba(0,0,0,0.08)]" },
};

describe("AC-005: style rules scan", () => {
  it("finds source files to scan", () => {
    expect(files.length).toBeGreaterThan(10);
  });

  for (const [rule, pattern] of Object.entries(forbidden)) {
    it(`no ${rule} in src/components or src/app/*.tsx`, () => {
      const hits = files.flatMap((file) =>
        readFileSync(file, "utf8")
          .split("\n")
          .flatMap((line, i) => {
            const exempt = allowed[rule];
            if (exempt && file.endsWith(exempt.file) && line.includes(exempt.line)) return [];
            return pattern.test(line) ? [`${file.slice(srcDir.length)}:${i + 1}: ${line.trim()}`] : [];
          }),
      );
      expect(hits).toEqual([]);
    });
  }
});
