# Agents: Tatemono Towers

- **Ports.** Only 6600 to 6624 (this repo's block): 6600 demo and dev server, 6601 tests, 6602 pictures, 6603 and up for worktrees. Every server names its port: `node scripts/serve.mjs 6600`. Check `lsof -iTCP:<port> -sTCP:LISTEN` before taking one.
- **Checks.** `pnpm check` is the gate: lint, types, the packed-package examples, tests with the coverage floor, the guides, the family block and the wording check. `pnpm test:freeze` checks that the 3D view asks nothing of the machine when nothing moves. The floor in `vitest.config.ts` may only rise. `pnpm check:standard` is the family's standard check. `pnpm pictures` retakes the README pictures in `docs/images`; `pnpm shoot` writes close-up renders to `pictures/` from `scripts/shots.json`.
- **The family's look comes from `@johnmorrisdotca/kazoku-ui`.** `scripts/check-standard.mjs`, `readme-lint.mjs`, `readme-pictures-lib.mjs` and `family-thumbnail.mjs` are the family's files: do not edit them here.
- **The README and guides are in English and Japanese.**
- **Real buildings are traced.** Trace anything that shows the building (photographs, elevations, sections, plans, diagrams), whatever its licence: the result is our own points and our own code. Open models, open city data and open photographs may be copied in when their licence, read on the source page, allows reuse under ours (public domain, CC0, CC BY, MIT and the like). No mesh or image file that is paid for, has no licence, or is share-alike, non-commercial or no-derivatives goes into the package, and no company logo or lettering. Record the page, author and licence of everything traced or copied in `NOTICE.md`, and name it in the landmark's `shape`.
- **Every height and floor count has a source,** read on its page: none from memory. A real tower records its architectural height, roof and tip apart where they differ.
- **Check each tower against a photograph** with `node scripts/overlay.ts`, and repeat floors, mullions and lattice members with `Builder.pane`, `block` and `stick` (`src/parts/`).
- **One description, two outputs.** A landmark builds a mesh; the SVG drawing is made from that mesh. Never draw one by hand.
- **Look at the pictures.** A landmark is done when it is recognised at 90 pixels high and holds up close. Passing tests is not the bar.
- **The statue's folds are hand-read curves** in `src/landmarks/liberty-drapery.ts`, taken by eye from the four elevations on sheet 15 of HAER NY-138.
- **The shown name** is in `src/name.ts` and `package.json`.
