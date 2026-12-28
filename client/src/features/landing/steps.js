import { allSystems } from '@/store/useAtlas';

const ghosted = (id, extra) => ({ ...allSystems('hidden'), skeletal: 'ghost', integumentary: 'ghost', [id]: 'solid', ...extra });

/** Scroll stops of the opening dissection. `camera`: yaw in radians, height looked at, distance, all in metres. */
export const STEPS = [
  { id: 'muscular', systems: { ...allSystems('hidden'), skeletal: 'solid', muscular: 'solid' }, camera: { yaw: -0.42, y: 1.18, distance: 3.1 } },
  {
    id: 'skeletal', systems: { ...allSystems('hidden'), skeletal: 'solid' }, camera: { yaw: 0.5, y: 1.3, distance: 2.5 },
    title: 'Lift the muscles and the skeleton is underneath', link: 'Open the skeleton',
    text: (n) => `${n} bones, cartilages, disks and ligaments, each one separate. Hide a rib, turn the pelvis, or pull the skull apart bone by bone.`,
  },
  {
    id: 'digestive', systems: ghosted('digestive', { respiratory: 'solid', urinary: 'solid', lymphatic: 'solid' }), camera: { yaw: -0.3, y: 1.27, distance: 2.15 },
    title: 'Behind the ribs, the organs sit in place', link: 'Open the digestive system',
    text: () => 'Click the liver to read what it does. Click it again to reach a single segment. The skin and bones stay as glass, so you always know where you are.',
  },
  {
    id: 'cardiovascular', systems: ghosted('cardiovascular'), camera: { yaw: 0.35, y: 1.06, distance: 3.6 },
    title: 'Follow the blood from the heart to the fingertips', link: 'Open the cardiovascular system',
    text: (n) => `${n} arteries, veins and parts of the heart. Arteries are red and veins are blue, except around the lungs, where the oxygen runs the other way.`,
  },
  {
    id: 'nervous', systems: ghosted('nervous'), camera: { yaw: -0.65, y: 1.6, distance: 0.98 },
    title: 'End inside the skull, one fold at a time', link: 'Open the nervous system',
    text: () => 'The cortex is divided into its named folds, with the thalamus, hippocampus and brainstem beneath them and the cranial nerves of the eye in front.',
  },
];

const ease = (t) => t * t * (3 - 2 * t);
/** Camera between two stops. `progress` counts stops, so 1.5 is halfway from the second to the third. */
export function cameraAt(progress) {
  const p = Math.min(Math.max(progress, 0), STEPS.length - 1);
  const i = Math.min(Math.floor(p), STEPS.length - 2);
  // Rest at each stop and travel in the middle half of the scroll between them.
  const t = ease(Math.min(Math.max((p - i - 0.25) / 0.5, 0), 1));
  const [a, b] = [STEPS[i].camera, STEPS[i + 1].camera];
  return Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * t]));
}
