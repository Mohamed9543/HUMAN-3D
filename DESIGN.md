# Design system

Tokens live in `client/src/index.css`. Use them, not raw colors.

**Color.** A dark lab where the anatomy is the only saturated thing. Background `#080D17`, surface `#101827`, panel `#141F30`. Text `#F1F5F9`, muted `#94A3B8`. Sky `#38BDF8` marks actions, selection and focus, nothing else. Success `#34D399`, warning `#FBBF24`, danger `#F87171`. Each system has one color, set in `data/systems.js` and always shown as a dot next to its name, never color alone.

**Type.** Archivo throughout. Headings use its wide cut, which is the voice of the brand. Latin names are italic. Counts use tabular figures. No uppercase labels.

**Shape.** Radius 6 px for controls, 8 to 12 px for floating panels. One-pixel borders separate; shadows are only for things that float over the model.

**Layout.** Workspace: 304 px, fluid, 336 px from 1100 px up. Below that, panels move beside the model (tablet) or beneath it (phone) with navigation at the bottom. Touch targets are at least 40 px in the toolbar and navigation.

**Motion.** 150 to 200 ms for controls. The camera and the layers move together, so a change of view reads as one action. Everything jumps to its end state under `prefers-reduced-motion`.

**Avoid.** Glow, gradient text, icon-card grids, decorative badges, invented numbers.
