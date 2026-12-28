const ROW = 30;

/**
 * Places atlas-style labels in the left and right margins, in the vertical order of their anchors so leader lines do not cross.
 * Labels that do not fit are dropped, smallest structure first. Pure function, so it can be tested without WebGL.
 */
export function layoutCallouts(anchors, { width, height, top = 64, bottom = 96, row = ROW }) {
  const capacity = Math.max(0, Math.floor((height - top - bottom) / row));
  const out = [];
  for (const side of ['left', 'right']) {
    const items = anchors
      .filter((a) => (a.x < width / 2 ? 'left' : 'right') === side)
      .sort((a, b) => b.size - a.size).slice(0, capacity)
      .sort((a, b) => a.y - b.y);
    let y = top;
    const placed = items.map((a) => { y = Math.max(y, a.y); const p = { ...a, side, labelY: y }; y += row; return p; });
    // Push the column back up if it ran past the bottom edge.
    let limit = height - bottom;
    for (let i = placed.length - 1; i >= 0; i--) { placed[i].labelY = Math.min(placed[i].labelY, limit); limit = placed[i].labelY - row; }
    out.push(...placed);
  }
  return out;
}
