# Agents: Tatemono Towers

- **Ports.** Only 6600 to 6624 (this repo's block): 6600 demo and dev server, 6601 tests, 6602 pictures, 6603 and up for worktrees. Every server names its port: `node scripts/serve.mjs 6600`. Check `lsof -iTCP:<port> -sTCP:LISTEN` before taking one.
- **Checks.** `pnpm check` runs lint, types, the build and the tests. `pnpm pictures` writes `pictures/` from `scripts/shots.json`.
- **Shapes come only from public domain, CC0 or CC BY sources,** or from our own design. Name each in the landmark's `shape` and in `NOTICE.md`. Nothing share-alike, non-commercial, no-derivatives or unlicensed.
- **One description, two outputs.** A landmark builds a mesh; the SVG drawing is made from that mesh. Never draw one by hand.
- **Look at the pictures.** A landmark is done when it is recognised at 90 pixels high and holds up close. Passing tests is not the bar.
- **The statue's folds are hand-read curves** in `src/landmarks/liberty-drapery.ts`, taken by eye from the four elevations on sheet 15 of HAER NY-138.
- **The shown name** is in `src/name.ts` and `package.json`.
