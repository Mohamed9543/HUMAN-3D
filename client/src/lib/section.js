/**
 * Anatomical planes. `axis` is the plane's normal. Unflipped, a section removes the side the axis points to
 * (left, front or upper) and `direction` is where the camera stands to look at the cut face.
 */
export const PLANES = {
  sagittal: { name: 'Sagittal', axis: 0, ends: ['Right', 'Left'], direction: [1, 0, 0] },
  coronal: { name: 'Coronal', axis: 2, ends: ['Back', 'Front'], direction: [0, 0, 1] },
  transverse: { name: 'Transverse', axis: 1, ends: ['Feet', 'Head'], direction: [0, 0.8, 0.6] },
};

// Share of the way along the axis: the midline, the middle of the chest, and the level of the heart.
const HOME = { sagittal: 0.5, coronal: 0.5, transverse: 0.74 };

export const rangeOf = (plane, bounds) => [bounds[PLANES[plane].axis], bounds[PLANES[plane].axis + 3]];
export const middleOf = (plane, box) => { const [a, b] = rangeOf(plane, box); return (a + b) / 2; };
export const homeOf = (plane, bounds) => { const [a, b] = rangeOf(plane, bounds); return a + (b - a) * HOME[plane]; };

/** [normal x, y, z, offset]: a point p is removed when dot(normal, p) > offset. */
export function clipOf({ plane, at, flip }) {
  const side = flip ? -1 : 1;
  const clip = [0, 0, 0, at * side];
  clip[PLANES[plane].axis] = side;
  return clip;
}

export function directionOf({ plane, flip }) {
  const { direction, axis } = PLANES[plane];
  return direction.map((c, k) => (flip && k === axis ? -c : c));
}
