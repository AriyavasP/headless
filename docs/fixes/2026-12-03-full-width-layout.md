# FIX-full-width-layout — page content spans the full viewport width

AC: Given any page at any viewport width, When the page renders, Then the content uses the full window width with only the side padding (15 px, 30 px from `lg`) — no centred max-width column.
Reproduce: open `/` at a window wider than 1260 px → content sits in a centred 1260 px column with empty margins left and right; the live reference (1577shop.co.th) spans the full width.
Files to touch: `src/app/globals.css` (the `container-page` utility), `docs/design/DESIGN.md` (container documentation line, if present).

Owner ruling 2026-12-03 (speed mode): no new e2e; verification = whole vitest suite + typecheck + build + owner visual check.
