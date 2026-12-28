// Colours follow the usual atlas conventions: arteries red, veins blue, nerves yellow. They do not show living tissue colour.
// In the pulmonary circuit the colours swap, because its arteries carry oxygen-poor blood.
export const KIND = { plain: 0, muscle: 1, bone: 2, organ: 3, brain: 4 };

const RULES = [
  [(s) => s.system === 'integumentary', (s) => (/hair|brow/i.test(s.name) ? ['#4a3a30', 'plain'] : ['#c79b7f', 'plain'])],
  [(s) => s.system === 'muscular' && /tendon|fascia|retinaculum|raphe|ligament|linea alba|tendinous|trochlea|iliotibial/i.test(s.name), () => ['#d9ccb4', 'plain']],
  // The diaphragm's fibres radiate, so the straight-fibre shading would be wrong on it.
  [(s) => /diaphragm/i.test(s.name), () => ['#9d4842', 'organ']],
  [(s) => s.system === 'muscular', () => ['#9d4842', 'muscle']],
  [(s) => s.system === 'skeletal' && /disk|symphysis|cartilage/i.test(s.name), () => ['#b9c7c4', 'plain']],
  [(s) => s.system === 'skeletal' && /ligament|membrane/i.test(s.name), () => ['#d3cbb6', 'plain']],
  [(s) => s.system === 'skeletal', () => ['#e2d5b8', 'bone']],
  [(s) => s.group === 'Teeth', () => ['#f0ebdd', 'plain']],
  [(s) => s.group === 'Heart', (s) => (/cusp|leaflet/i.test(s.name) ? ['#e3cfb4', 'plain'] : ['#a03f3a', 'organ'])],
  [(s) => s.system === 'cardiovascular' && /biliary|hepatic duct/i.test(s.name), () => ['#6f8f4e', 'organ']],
  [(s) => s.group === 'Pulmonary circulation', (s) => (/vein|venous|tributary/i.test(s.name) ? ['#c93a38', 'organ'] : ['#4a6db3', 'organ'])],
  [(s) => /pulmonary artery|pulmonary trunk/i.test(s.name), () => ['#4a6db3', 'organ']],
  [(s) => s.system === 'cardiovascular' && /vein|vena|venous|sinus|tributary/i.test(s.name), () => ['#3f66ad', 'organ']],
  [(s) => s.system === 'cardiovascular', () => ['#cb3634', 'organ']],
  [(s) => s.group === 'Cranial nerves', () => ['#e6c75c', 'plain']],
  [(s) => s.group === 'Ventricles and coverings', () => ['#6fa9b8', 'plain']],
  [(s) => s.group === 'Eye', (s) => (/sclera|vitreous|cornea|lens|chamber/i.test(s.name) ? ['#e4e8ea', 'organ'] : /iris|choroid|ciliaris/i.test(s.name) ? ['#5d4a3a', 'plain'] : /retina/i.test(s.name) ? ['#c9793f', 'plain'] : ['#d6a48f', 'plain'])],
  [(s) => s.group === 'Deep brain structures', () => ['#c99b8b', 'brain']],
  [(s) => s.system === 'nervous', () => ['#d8aa9c', 'brain']],
  [(s) => s.group === 'Lungs', () => ['#cf8a86', 'organ']],
  [(s) => s.system === 'respiratory', (s) => (/cartilage|epiglottis/i.test(s.name) ? ['#c3d0cd', 'plain'] : ['#cfc0b0', 'plain'])],
  [(s) => /gallbladder|cystic|hepatic duct|biliary|bile|caudate lobe of liver$/i.test(s.name) && !/lobe/i.test(s.name), () => ['#6f8f4e', 'organ']],
  [(s) => /hepatovenous|lobe of liver/i.test(s.name), () => ['#803c2c', 'organ']],
  [(s) => s.group === 'Pancreas', () => ['#d6a870', 'organ']],
  [(s) => /mesentery|meso/i.test(s.name), () => ['#d9bd84', 'plain']],
  [(s) => s.group === 'Large intestine', () => ['#b97a66', 'organ']],
  [(s) => s.group === 'Small intestine', () => ['#d3907c', 'organ']],
  [(s) => /gingiva|tongue/i.test(s.name), () => ['#bf5f5c', 'organ']],
  [(s) => s.system === 'digestive', () => ['#c98573', 'organ']],
  [(s) => /kidney/i.test(s.name), () => ['#8c3d34', 'organ']],
  [(s) => s.system === 'urinary', () => ['#d8b377', 'organ']],
  [(s) => /spleen/i.test(s.name), () => ['#6d2b40', 'organ']],
  [(s) => s.system === 'lymphatic', () => ['#c08a78', 'organ']],
  [(s) => s.system === 'endocrine', () => ['#dba43d', 'organ']],
  [(s) => s.system === 'reproductive', () => ['#c79285', 'organ']],
];

export function lookOf(structure) {
  const [color, kind] = RULES.find(([test]) => test(structure))?.[1](structure) ?? ['#b8b0a8', 'plain'];
  return { color, kind: KIND[kind] };
}
