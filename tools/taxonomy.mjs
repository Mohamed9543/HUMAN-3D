// Curated mapping from FMA concepts (as used by BodyParts3D) to the systems, groups and organs shown in the app.
// Every rule names FMA concept ids, so it can be checked against the source tables.

/** Preferred name where several concepts describe one mesh equally well. element file id -> FMA concept name */
export const NAME_TIES = {
  FJ1932: 'abdominal aorta', FJ2810: 'skin', FJ2432: 'posterior leaflet of mitral valve',
  FJ2418: 'anterolateral head of lateral papillary muscle of left ventricle', FJ3395: 'vomer', FJ2599: 'cecum',
  FJ1459: 'right serratus anterior', FJ3393: 'sacrum', FJ3152: 'right hip bone', FJ3288: 'left hip bone',
  FJ1471M: 'flexor retinaculum of left wrist', FJ2762: 'uvular muscle', FJ3309: 'occipital bone', FJ3199: 'ethmoid',
  FJ3289: 'mandible', FJ3392: 'right zygomatic bone', FJ3287: 'left zygomatic bone', FJ3369: 'right inferior nasal concha',
  FJ3263: 'left inferior nasal concha', FJ2557: 'septal nasal cartilage', FJ1252: 'gingiva of upper jaw',
  FJ1737: 'central canal of spinal cord', FJ2429: 'lateral papillary muscle of left ventricle',
};

/** Blood-pool volumes and other spaces that sit exactly inside a wall mesh; drawing both only causes z-fighting. */
export const SKIP = /^(cavity of (left|right) (atrium|ventricle)|anatomical conduit space|subdivision of subarachnoid space|maxillary part of mouth|(left|right) lacrimal lake)$/;

const has = (e, ...ids) => ids.some((id) => e.concepts.has(id));
const region = (e) => {
  const [x, y] = e.center; // metres; y up from the soles
  if (y > 1.42 && Math.abs(x) < 0.12) return 'head';
  if (y < 0.86 && Math.abs(x) < 0.24) return 'lower';
  if (Math.abs(x) > 0.17) return 'upper';
  return 'trunk';
};
const REGION = { head: 'head and neck', trunk: 'trunk', upper: 'upper limb', lower: 'lower limb' };
const n = (re) => (e) => re.test(e.name);

// First match wins. [system, group label or function, test]
export const RULES = [
  ['integumentary', 'Skin and hair', n(/^skin$|^hair|hairs?$|eyebrow|eyelash|auriculotemporal part|external ear|^lip$/)],
  ['digestive', 'Liver and biliary tract', n(/hepatovenous|lobe of liver$|biliary/)],
  ['digestive', 'Teeth', (e) => has(e, 'FMA12516')],
  ['digestive', 'Mouth and salivary glands', n(/gingiva|tongue|sublingual gland|submandibular gland|parotid|subdivision of mouth|uvula$/)],
  ['endocrine', 'Endocrine glands', n(/pituitary|adrenal gland|pineal|thyroid gland/)],
  ['lymphatic', 'Lymphoid organs', n(/^spleen|thymus/)],
  ['urinary', 'Urinary organs', n(/kidney$|ureter$|urinary bladder|^urethra/)],
  ['reproductive', 'Male reproductive organs', (e) => /testis$|epididymis$|deferent duct|seminal vesicle|^prostate|penis$|genital system/.test(e.name) && !/artery|vein/.test(e.name)],
  ['nervous', 'Eye', (e) => has(e, 'FMA54449', 'FMA54450', 'FMA54448') && !has(e, 'FMA5022', 'FMA50722') || /eyeball|cornea|sclera|choroid$|iris$|lens$|vitreous|retina$|ciliaris|lacrimal|nasolacrimal|tarsal plate/.test(e.name) && !/bone|nerve|artery|vein/.test(e.name)],
  // The source tables do not link the ventricular wall (FMA13884) to the heart.
  ['cardiovascular', 'Heart', (e) => has(e, 'FMA13884') || (has(e, 'FMA7088') && !has(e, 'FMA50722'))],
  ['cardiovascular', 'Coronary vessels', (e) => has(e, 'FMA7088') || (has(e, 'FMA49893', 'FMA12846'))],
  ['respiratory', 'Larynx', (e) => has(e, 'FMA55097', 'FMA55108') || /larynx|cricoid|thyroid cartilage|arytenoid|corniculate|cuneiform cartilage|epiglottis|vocal ligament|conus elasticus|cricothyroid ligament|thyrohyoid (membrane|ligament)/.test(e.name) && !has(e, 'FMA5022')],
  ['respiratory', 'Nose', n(/nasal cartilage|alar cartilage/)],
  ['respiratory', 'Trachea and bronchi', (e) => /trachea|bronch/.test(e.name) && !/artery|vein|branch/.test(e.name)],
  ['muscular', (e) => muscleGroup(e), (e) => has(e, 'FMA5022', 'FMA10474', 'FMA85453', 'FMA32558') || /trapezius|tendon|fascia|retinaculum|raphe|levator ani|trochlea of|check ligament|tendinous ring|linea alba|iliotibial|lumbrical|muscle|serratus/.test(e.name)],
  ['cardiovascular', 'Pulmonary circulation', (e) => has(e, 'FMA45621', 'FMA66326', 'FMA66643')],
  ['cardiovascular', 'Liver and portal vessels', (e) => has(e, 'FMA45628', 'FMA66645')],
  ['cardiovascular', (e) => `Veins of the ${REGION[region(e)]}`, (e) => has(e, 'FMA50723', 'FMA86188', 'FMA45626') || /vein|venous|sinus$/.test(e.name)],
  ['cardiovascular', (e) => `Arteries of the ${REGION[region(e)]}`, (e) => has(e, 'FMA50720', 'FMA86187', 'FMA45623', 'FMA50722') || /arter|aorta|palmar arch/.test(e.name)],
  ['digestive', 'Liver and biliary tract', (e) => has(e, 'FMA7197', 'FMA71856') || /hepat|liver|gallbladder|cystic duct|bile/.test(e.name)],
  ['digestive', 'Pancreas', n(/pancrea/)],
  ['digestive', 'Stomach and esophagus', n(/stomach|esophagus|pharynx/)],
  ['digestive', 'Small intestine', n(/duodenum|jejunum|ileum|mesentery of small/)],
  ['digestive', 'Large intestine', n(/colon|cecum|rectum|appendix|taenia|mesocolon|mesoappendix/)],
  ['nervous', 'Cranial nerves', n(/nerve|ganglion|optic (chiasm|tract)|parasympathetic/)],
  ['nervous', 'Ventricles and coverings', (e) => /ventric|choroid plexus|aqueduct|central canal|dura|arachnoid|tentorium/.test(e.name)],
  ['nervous', 'Spinal cord', n(/spinal cord/)],
  ['nervous', 'Brainstem and cerebellum', n(/cerebellum|pons|medulla oblongata|midbrain|colliculus|hindbrain|metencephalon|tegmentum|tectum/)],
  ['nervous', 'Cerebral cortex', n(/gyrus|gyri|lobe|lobule|insula|lamina of cerebral/)],
  ['nervous', 'Deep brain structures', (e) => has(e, 'FMA55675', 'FMA50801', 'FMA7157', 'FMA62000') || /commissure|fornix|callosum|thalam|putamen|pallidus|caudate|amygdala|geniculate|stria|septum of tel|decussation|telencephalon|habenula|capsule|diencephalon|interpeduncular|lamina terminalis|mammillary/.test(e.name)],
  ['skeletal', 'Vertebral column', (e) => has(e, 'FMA13478', 'FMA10446', 'FMA9914') || /sacrum|coccyx|intervertebral/.test(e.name)],
  ['skeletal', 'Skull', (e) => has(e, 'FMA46565') || /hyoid|mandible|maxilla|zygomatic|ethmoid|sphenoid|occipital bone|temporal bone|nasal concha|vomer|parietal|frontal bone/.test(e.name)],
  ['skeletal', 'Thoracic cage', (e) => has(e, 'FMA7480', 'FMA7574', 'FMA7591') || /sternum|manubrium|xiphoid/.test(e.name)],
  ['skeletal', 'Joints and ligaments', n(/ligament|membrane|cartilage|meniscus|part of (left|right) knee/)],
  ['skeletal', 'Upper limb', (e) => has(e, 'FMA7185', 'FMA7186') || /clavicle|scapula|humerus|radius|ulna|finger|thumb|metacarpal/.test(e.name)],
  ['skeletal', 'Lower limb', (e) => has(e, 'FMA7187', 'FMA7188') || /hip bone|femur|tibia|fibula|patella|toe|metatarsal|foot|sesamoid/.test(e.name)],
];

function muscleGroup(e) {
  if (has(e, 'FMA49033') || /check ligament|tendinous ring|trochlea of|palpebrae/.test(e.name)) return 'Muscles of the eye';
  if (has(e, 'FMA9617') || /longus c|rectus capitis (anterior|lateralis)|cervical intertransv/.test(e.name)) return 'Neck';
  if (has(e, 'FMA46562', 'FMA46619', 'FMA46751', 'FMA9616', 'FMA46290') || /raphe|palat|gloss|uvular/.test(e.name)) return 'Head, face and throat';
  if (/psoas|iliacus|iliotibial/.test(e.name)) return 'Hip and lower limb';
  if (has(e, 'FMA9621') || /trapezius|deltoid|serratus anterior|wrist|upper limb|hand/.test(e.name)) return 'Shoulder and upper limb';
  if (has(e, 'FMA22594', 'FMA32515') || /interspinales/.test(e.name)) return 'Back';
  if (has(e, 'FMA9622') || /lower limb|calcaneal|foot|toe/.test(e.name)) return 'Hip and lower limb';
  if (/levator ani|perine|anal|coccygeus|urethrae|bulbo|ischiocav/.test(e.name)) return 'Pelvic floor';
  const r = region(e);
  return { head: 'Head, face and throat', upper: 'Shoulder and upper limb', lower: 'Hip and lower limb', trunk: 'Chest and abdomen' }[r];
}

/** Structures that anatomically belong to more than their primary system. */
export const ALSO = [
  [/pancrea/, ['endocrine']], [/testis/, ['endocrine']], [/hypothalam/, ['endocrine']],
  [/thymus/, ['immune', 'endocrine']], [/^spleen/, ['immune']],
  [/^urethra/, ['reproductive']], [/pituitary|pineal/, ['nervous']], [/pharynx/, ['respiratory']], [/^diaphragm$/, ['respiratory']],
];

/** Paired muscles modelled as separate heads. */
const heads = (id, name, re) => ['Right', 'Left'].map((side) => ({
  id: `${side.toLowerCase()}-${id}`, name: `${side} ${name}`, system: 'muscular',
  test: (e) => e.system === 'muscular' && e.name.includes(side.toLowerCase()) && re.test(e.name),
}));
/** `pick: false` marks a grouping that can be searched and focused, while a click still selects the individual part. */
const region3d = (id, name, system, group) => ({ id, name, system, pick: false, test: (e) => e.system === system && e.group === group });

/** Organs assembled from several meshes. The first click selects the organ, a second click selects the part. */
export const ORGANS = [
  region3d('skull', 'Skull', 'skeletal', 'Skull'),
  region3d('vertebral-column', 'Vertebral column', 'skeletal', 'Vertebral column'),
  region3d('thoracic-cage', 'Thoracic cage', 'skeletal', 'Thoracic cage'),
  region3d('teeth', 'Teeth', 'digestive', 'Teeth'),
  { id: 'aorta', name: 'Aorta', fma: 'FMA3734', system: 'cardiovascular', test: (e) => /^(ascending|abdominal|descending thoracic|descending) aorta$|^arch of aorta$/.test(e.name) },
  ...heads('deltoid', 'deltoid', /deltoid/),
  ...heads('trapezius', 'trapezius', /trapezius/),
  ...heads('pectoralis-major', 'pectoralis major', /pectoralis major/),
  ...heads('biceps-brachii', 'biceps brachii', /biceps brachii/),
  ...heads('triceps-brachii', 'triceps brachii', /triceps brachii/),
  ...heads('biceps-femoris', 'biceps femoris', /biceps femoris/),
  ...heads('gastrocnemius', 'gastrocnemius', /gastrocnemius/),
  { id: 'heart', name: 'Heart', fma: 'FMA7088', system: 'cardiovascular', test: (e) => ['Heart', 'Coronary vessels'].includes(e.group) },
  { id: 'brain', name: 'Brain', fma: 'FMA50801', system: 'nervous', test: (e) => ['Cerebral cortex', 'Deep brain structures', 'Brainstem and cerebellum'].includes(e.group) },
  { id: 'liver', name: 'Liver', fma: 'FMA7197', system: 'digestive', test: (e) => /hepatovenous|lobe of liver$/.test(e.name) },
  { id: 'right-lung', name: 'Right lung', fma: 'FMA7309', system: 'respiratory', test: (e) => e.group === 'Lungs' && /right/i.test(e.name) },
  { id: 'left-lung', name: 'Left lung', fma: 'FMA7310', system: 'respiratory', test: (e) => e.group === 'Lungs' && /left/i.test(e.name) },
  { id: 'bronchial-tree', name: 'Bronchial tree', fma: 'FMA26660', system: 'respiratory', test: (e) => /bronch/.test(e.name) && e.system === 'respiratory' },
  { id: 'larynx', name: 'Larynx', fma: 'FMA55097', system: 'respiratory', test: (e) => e.group === 'Larynx' },
  { id: 'small-intestine', name: 'Small intestine', fma: 'FMA7200', system: 'digestive', test: (e) => e.group === 'Small intestine' && !/mesentery/.test(e.name) },
  { id: 'large-intestine', name: 'Large intestine', fma: 'FMA7201', system: 'digestive', test: (e) => e.group === 'Large intestine' && !/meso/.test(e.name) },
  { id: 'pancreas', name: 'Pancreas', fma: 'FMA7198', system: 'digestive', test: (e) => e.group === 'Pancreas' },
  { id: 'thymus', name: 'Thymus', fma: 'FMA9607', system: 'lymphatic', test: (e) => /thymus/.test(e.name) },
  { id: 'right-eye', name: 'Right eyeball', fma: 'FMA12514', system: 'nervous', test: (e) => e.group === 'Eye' && /right/.test(e.name) && !/lacrimal|tarsal/.test(e.name) },
  { id: 'left-eye', name: 'Left eyeball', fma: 'FMA12515', system: 'nervous', test: (e) => e.group === 'Eye' && /left/.test(e.name) && !/lacrimal|tarsal/.test(e.name) },
];

export const LAYER_OF_SYSTEM = {
  integumentary: 'skin', muscular: 'muscles', skeletal: 'skeleton', cardiovascular: 'vessels', nervous: 'nerves',
  respiratory: 'organs', digestive: 'organs', urinary: 'organs', reproductive: 'organs', endocrine: 'organs', lymphatic: 'organs',
};

/** Triangle share relative to source density: large smooth surfaces and headline organs need more than their share. */
/** Fewest triangles per structure, so that small bones and glands stay smooth when they fill the screen. */
export const FLOOR = { cardiovascular: 160, muscular: 420, nervous: 600, skeletal: 1000, integumentary: 400 };
export const FLOOR_ORGAN = 2600; // everything else: few structures, all looked at closely
export const DETAIL = [
  [/^skin$/, 14], [/^wall of (ventricle|left atrium|right atrium)/, 2.6], [/gyrus|lobe$|lobule|cerebellum|insula/, 1.7],
  [/aorta|vena cava|carotid|stomach|kidney$|hepatovenous|colon|duodenum/, 1.8], [/skull|frontal bone|mandible|maxilla|parietal|temporal bone|hip bone|scapula|sphenoid/, 1.4],
];
