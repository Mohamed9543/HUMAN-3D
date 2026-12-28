/** Opacity levels sent to the GPU. Anything between HIDDEN and SOLID is drawn as a translucent shell. */
export const HIDDEN = 0;
export const GHOST = 0.3;
export const XRAY = 0.16;
export const SOLID = 1;
const LEVEL = { hidden: HIDDEN, ghost: GHOST, solid: SOLID };

/**
 * Turns the viewer state into one opacity per structure. This is the single source of truth for what is visible.
 * A structure that belongs to several systems takes the most visible of them.
 */
export function computeAppearance(catalog, { systems, hidden, isolated, selected, xray }) {
  const out = new Float32Array(catalog.structures.length);
  const parts = (id) => new Set(id ? catalog.get(id)?.parts ?? [] : []);
  const isolatedParts = parts(isolated);
  const selectedParts = parts(selected);
  catalog.structures.forEach((s, i) => {
    let level = LEVEL[systems[s.system]] ?? HIDDEN;
    for (const a of s.also ?? []) level = Math.max(level, LEVEL[systems[a]] ?? HIDDEN);
    if (hidden.has(i)) level = HIDDEN;
    else if (isolatedParts.size) level = isolatedParts.has(i) ? SOLID : xray ? Math.min(level, XRAY) : HIDDEN;
    else if (xray && !selectedParts.has(i)) level = Math.min(level, XRAY);
    else if (xray) level = SOLID;
    // Translucent skin is there for the outline of the body. Hair and ears would only blur the head.
    if (level < SOLID && s.system === 'integumentary' && s.name !== 'Skin') level = HIDDEN;
    out[i] = level;
  });
  return out;
}

/** Packs that must be in memory to draw the current state. */
export function requiredPacks(catalog, systems) {
  const need = new Set();
  for (const [id, mode] of Object.entries(systems)) if (mode !== 'hidden') for (const p of catalog.packsFor(id)) need.add(p);
  return [...need];
}
