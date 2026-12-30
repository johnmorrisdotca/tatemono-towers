---
title: Upgrading
section: upgrading
order: 5
description: What changes between versions and what stays.
---

## 0.2

`svgOf` and `svgGroupOf` now draw the light model unless you ask for the full one. In 0.1 a drawing over 700 pixels high used the full model by itself. To keep that picture, pass `detail: "full"`.

Landmarks gained `at` (latitude and longitude) and `turn` (the direction it faces). Nothing that was there before has been renamed or removed.

## 0.1

This is the first version, so there is nothing to change yet.

While the version starts with 0, a shape can be improved in any release, so a drawing may differ from one version to the next. Ids, heights in metres and the direction of the axes are meant to stay. Fix the version you use if a picture must not change.
