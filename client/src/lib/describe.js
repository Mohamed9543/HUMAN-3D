/** Everyday category of a unit, derived from its system and name. */
export function categoryOf(unit) {
  const { name, system, group, kind } = unit;
  if (unit.pickable === false) return 'Region';
  if (/tendon|fascia|retinaculum|raphe|ligament|membrane|linea alba|tract$/i.test(name) && ['muscular', 'skeletal'].includes(system)) return 'Connective tissue';
  if (/disk|symphysis|cartilage/i.test(name)) return 'Cartilage';
  if (system === 'muscular') return 'Muscle';
  if (system === 'skeletal') return 'Bone';
  if (group === 'Teeth') return 'Tooth';
  if (system === 'cardiovascular' && unit.id !== 'heart') {
    if (group === 'Heart') return 'Part of the heart';
    if (/vein|vena|venous|coronary sinus/i.test(name)) return 'Vein';
    return 'Artery';
  }
  if (group === 'Cranial nerves') return 'Nerve';
  if (kind === 'structure' && ['Cerebral cortex', 'Deep brain structures', 'Brainstem and cerebellum'].includes(group)) return 'Part of the brain';
  return kind === 'organ' ? 'Organ' : 'Organ or organ part';
}

export const SOURCES = {
  bp3d: { name: 'BodyParts3D 4.0', url: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/desc.html' },
  hra: { name: 'Human Reference Atlas, scaled to this body', url: 'https://humanatlas.io/3d-reference-library' },
};
