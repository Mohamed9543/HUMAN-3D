// Quiz questions point at entries in content.js, so an answer can only be a fact that is written and cited there.
// The wrong options are chosen by hand: none of them does what the question asks.
const does = (key, fn, ...others) => ({ kind: 'function', key, fn, others });
const lies = (key, ...others) => ({ kind: 'location', key, others });
const looks = (key, ...others) => ({ kind: 'model', key, others });
const belongs = (key, ...others) => ({ kind: 'system', key, others }); // the others are systems

export const QUIZZES = [
  {
    id: 'cardiovascular', title: 'Heart and vessels', systems: ['cardiovascular'],
    questions: [
      looks('heart', 'spleen', 'kidney', 'thymus'),
      does('heart', 0, 'aorta', 'right-lung', 'spleen'),
      does('aorta', 0, 'superior vena cava', 'inferior vena cava', 'internal jugular vein'),
      does('superior vena cava', 0, 'inferior vena cava', 'aorta', 'great saphenous vein'),
      lies('common carotid artery', 'femoral artery', 'renal artery', 'radial artery'),
      does('vertebral artery', 0, 'internal carotid artery', 'radial artery', 'renal artery'),
      does('renal artery', 0, 'popliteal artery', 'subclavian artery', 'common carotid artery'),
      does('great saphenous vein', 0, 'internal jugular vein', 'superior vena cava', 'popliteal artery'),
    ],
  },
  {
    id: 'respiratory', title: 'Airway and lungs', systems: ['respiratory'],
    questions: [
      belongs('trachea', 'digestive', 'cardiovascular', 'lymphatic'),
      does('trachea', 0, 'esophagus', 'epiglottis', 'diaphragm'),
      does('larynx', 1, 'trachea', 'epiglottis', 'bronchial-tree'),
      does('epiglottis', 0, 'tongue', 'trachea', 'diaphragm'),
      does('diaphragm', 0, 'external oblique', 'trapezius', 'right-lung'),
      does('right-lung', 0, 'trachea', 'heart', 'diaphragm'),
      looks('larynx', 'trachea', 'thymus', 'hyoid bone'),
      looks('bronchial-tree', 'trachea', 'aorta', 'esophagus'),
    ],
  },
  {
    id: 'digestive', title: 'Digestion', systems: ['digestive'],
    questions: [
      does('esophagus', 0, 'trachea', 'duodenum', 'rectum'),
      does('stomach', 2, 'liver', 'gallbladder', 'large-intestine'),
      does('liver', 0, 'gallbladder', 'pancreas', 'stomach'),
      does('gallbladder', 0, 'liver', 'duodenum', 'pancreas'),
      does('pancreas', 1, 'liver', 'spleen', 'adrenal gland'),
      does('small-intestine', 1, 'large-intestine', 'stomach', 'esophagus'),
      lies('appendix', 'gallbladder', 'rectum', 'spleen'),
      looks('large-intestine', 'small-intestine', 'stomach', 'liver'),
    ],
  },
  {
    id: 'skeletal', title: 'Bones', systems: ['skeletal'],
    questions: [
      looks('femur', 'humerus', 'tibia', 'fibula'),
      looks('scapula', 'hip bone', 'sacrum', 'body of sternum'),
      does('vertebral-column', 1, 'thoracic-cage', 'hip bone', 'femur'),
      does('atlas', 1, 'axis', 'hyoid bone', 'mandible'),
      does('patella', 0, 'fibula', 'calcaneus', 'talus'),
      does('radius', 0, 'humerus', 'scaphoid', 'clavicle'),
      does('clavicle', 0, 'scapula', 'humerus', 'ulna'),
      does('temporal bone', 0, 'frontal bone', 'occipital bone', 'sphenoid bone'),
      belongs('hyoid bone', 'muscular', 'digestive', 'respiratory'),
    ],
  },
  {
    id: 'muscular', title: 'Muscles', systems: ['muscular'],
    questions: [
      does('biceps-brachii', 1, 'triceps-brachii', 'brachialis', 'pectoralis-major'),
      does('triceps-brachii', 0, 'biceps-brachii', 'brachialis', 'deltoid'),
      lies('deltoid', 'trapezius', 'triceps-brachii', 'pectoralis-major'),
      does('serratus anterior', 0, 'trapezius', 'supraspinatus', 'sternocleidomastoid'),
      does('gluteus maximus', 0, 'rectus femoris', 'soleus', 'tibialis anterior'),
      does('gastrocnemius', 0, 'tibialis anterior', 'vastus lateralis', 'sartorius'),
      does('tibialis anterior', 0, 'gastrocnemius', 'soleus', 'biceps-femoris'),
      looks('sartorius', 'rectus femoris', 'vastus medialis', 'gastrocnemius'),
    ],
  },
  {
    id: 'nervous', title: 'Brain and senses', systems: ['nervous'],
    questions: [
      looks('cerebellum', 'thalamus', 'pons', 'hippocampus'),
      does('cerebellum', 0, 'occipital lobe', 'thalamus', 'hippocampus'),
      does('medulla oblongata', 0, 'cerebellum', 'amygdala', 'corpus callosum'),
      does('hippocampus', 0, 'pons', 'optic nerve', 'precentral gyrus'),
      does('occipital lobe', 0, 'cerebellum', 'corpus callosum', 'precentral gyrus'),
      does('corpus callosum', 0, 'pons', 'optic nerve', 'hypothalamus'),
      does('precentral gyrus', 0, 'postcentral gyrus', 'occipital lobe', 'hypothalamus'),
      does('hypothalamus', 1, 'pineal body', 'amygdala', 'pons'),
    ],
  },
  {
    id: 'pelvic', title: 'Urinary and reproductive organs', systems: ['urinary', 'reproductive'],
    questions: [
      looks('kidney', 'spleen', 'testis', 'adrenal gland'),
      belongs('ureter', 'digestive', 'reproductive', 'endocrine'),
      does('kidney', 3, 'adrenal gland', 'urinary bladder', 'spleen'),
      does('ureter', 0, 'urethra', 'deferent duct', 'renal artery'),
      does('urinary bladder', 0, 'kidney', 'prostate', 'seminal vesicle'),
      does('testis', 1, 'prostate', 'epididymis', 'seminal vesicle'),
      does('epididymis', 0, 'testis', 'prostate', 'urethra'),
      does('ovary', 0, 'uterus', 'adrenal gland', 'pituitary gland'),
      does('uterus', 0, 'ovary', 'urinary bladder', 'rectum'),
    ],
  },
  {
    id: 'glands', title: 'Glands, immunity and skin', systems: ['endocrine', 'lymphatic', 'immune', 'integumentary'],
    questions: [
      belongs('spleen', 'digestive', 'endocrine', 'urinary'),
      does('pituitary gland', 1, 'pineal body', 'thyroid', 'adrenal gland'),
      does('pineal body', 0, 'pituitary gland', 'thymus', 'hypothalamus'),
      does('thyroid', 0, 'pituitary gland', 'adrenal gland', 'pancreas'),
      lies('adrenal gland', 'thymus', 'ovary', 'thyroid'),
      does('thymus', 0, 'spleen', 'lymph-nodes', 'thyroid'),
      does('spleen', 0, 'thymus', 'lymph-nodes', 'pancreas'),
      does('skin', 3, 'thyroid', 'thymus', 'adrenal gland'),
    ],
  },
];

/** Drawn from all the others each time it is opened. */
export const MIXED = { id: 'mixed', title: 'A bit of everything', systems: [], size: 10 };
export const quizById = Object.fromEntries([...QUIZZES, MIXED].map((q) => [q.id, q]));
export const quizOf = (systemId) => QUIZZES.find((q) => q.systems.includes(systemId));
