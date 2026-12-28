import { directionOf, PLANES } from '@/lib/section';

export const FOV = 26;
const HALF = (FOV * Math.PI) / 360;

export const PRESETS = {
  front: { name: 'Front', direction: [0, 0, 1] },
  back: { name: 'Back', direction: [0, 0, -1] },
  // Sides are the body's own: its left side faces +x.
  left: { name: 'Left side', direction: [1, 0, 0] },
  right: { name: 'Right side', direction: [-1, 0, 0] },
  top: { name: 'Top', direction: [0, 1, 0.0001] },
  bottom: { name: 'Bottom', direction: [0, -1, 0.0001] },
};

const place = (target, direction, distance) => ({ target, distance, eye: target.map((c, k) => c + direction[k] * distance) });

/** Camera placement that fits the whole body from a preset direction, at any aspect ratio. `fit` is the share of the height left free by overlays. */
export function framePreset(id, bounds, aspect, fit = 1) {
  const { direction } = PRESETS[id];
  const size = [0, 1, 2].map((k) => bounds[k + 3] - bounds[k]);
  const vertical = Math.abs(direction[1]) > 0.5;
  const [w, h] = vertical ? [size[0], size[2]] : [Math.abs(direction[0]) > 0.5 ? size[2] : size[0], size[1]];
  const depth = vertical ? size[1] / 2 : 0;
  const distance = Math.max((h * 0.5 * 1.06) / (Math.tan(HALF) * fit), (w * 0.5 * 1.12) / (Math.tan(HALF) * aspect)) + depth;
  return place([0, 1, 2].map((k) => (bounds[k] + bounds[k + 3]) / 2), direction, distance);
}

/**
 * Camera placement for one structure. The camera looks from the outside of the body toward the structure:
 * from behind for posterior ones, from the side for lateral ones, and slightly turned so depth stays readable.
 * `from` overrides that direction. `smallest` is the least radius shown, which leaves small structures some surroundings.
 */
export function frameBox(box, bounds, aspect, fit = 1, from = null, smallest = 0.05) {
  const target = [0, 1, 2].map((k) => (box[k] + box[k + 3]) / 2);
  const radius = Math.max(smallest, Math.hypot(box[3] - box[0], box[4] - box[1], box[5] - box[2]) / 2);
  const out = [target[0], target[2] - (bounds[2] + bounds[5]) / 2];
  // Midline structures are seen from the front. Elsewhere the front is preferred unless the structure sits clearly at the back.
  const forward = out[1] > -0.05 ? out[1] + 0.06 : out[1];
  const angle = Math.hypot(...out) < 0.045 ? 0.3 : Math.atan2(out[0] * 0.8, forward);
  const direction = from ?? [Math.sin(angle), 0.1, Math.cos(angle)];
  const l = Math.hypot(...direction);
  const distance = (radius * 1.22) / Math.sin(Math.atan(Math.tan(HALF) * Math.min(fit, aspect)));
  return place(target, direction.map((c) => c / l), distance);
}

/** Camera placement that faces the cut. A transverse cut is framed on the slice itself, the others on the whole body. */
export function frameSection(section, bounds, aspect, fit = 1) {
  const { axis } = PLANES[section.plane];
  const direction = directionOf(section);
  if (axis !== 1) return framePreset(Object.keys(PRESETS).find((k) => PRESETS[k].direction.every((c, i) => c === direction[i] || (!c && !direction[i]))), bounds, aspect, fit);
  const target = [0, 1, 2].map((k) => (k === axis ? section.at : (bounds[k] + bounds[k + 3]) / 2));
  const half = (bounds[3] - bounds[0]) / 2;
  return place(target, direction, Math.max((half * 1.1) / (Math.tan(HALF) * aspect), (half * 0.9) / (Math.tan(HALF) * fit)));
}
