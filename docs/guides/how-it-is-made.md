---
title: How the shapes are made
section: explanation
order: 3
description: One description gives the 3D model and the drawing, and every shape says what it was traced from.
---

## One description, two outputs

Each landmark is code that builds triangles, one group for each material. The 3D model is those triangles. The drawing is the same triangles seen flat from one side, far faces first. The two cannot drift apart.

A drawing has two levels of detail. `light` is for a line-up, where the thing is small. `full` is for a close look. Left out, a drawing is made from `light`, whatever its size.

## Where the shapes come from

- The Eiffel Tower is built panel by panel from plate I of Gustave Eiffel's book of 1900, which is in the public domain.
- The Statue of Liberty follows the measured drawings of the Historic American Engineering Record, HAER NY-138, a public domain work of the United States government.
- The other towers are traced from photographs, architects' drawings and engineers' papers, and stand to their published heights. Fine carving, lettering and the buildings round each one are simplified or left out.
- The ten-storey building, the person and The Sunken City are our own designs. The city is built a block at a time. Its walls and openings give both the mesh and the collision boxes. The colours, patterns and signs are made at build time.

No model, photograph or drawing from another project is in the package. `NOTICE.md` names every source with its author and licence. Each record carries its `licence`, `credit`, `basedOn` and `heightSource`, so you can show them beside a drawing.

```js
import { LANDMARKS } from "@johnmorrisdotca/tatemono-towers";

for (const one of LANDMARKS) console.log(one.name.en, one.height, one.shape.credit.en);
```
