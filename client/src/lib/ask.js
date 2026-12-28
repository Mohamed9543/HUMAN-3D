import { REFERENCES } from '../data/references.js';
import { SYSTEMS, systemById } from '../data/systems.js';
import { normalise, searchNames } from './catalog.js';
import { categoryOf } from './describe.js';

/*
 * HUMAN AI without an AI service. It finds the entry or the sentence that answers a question and quotes it.
 * It never writes anatomy itself: `text` only frames the answer, and every fact is in `quotes`.
 *
 * answer = {
 *   kind: 'answer' | 'closest' | 'spelling' | 'unknown' | 'medical' | 'about',
 *   text: string,
 *   quotes: [{ unit: id | null, system: id | null, title, parts: [{ field, text: string[] }], refs: [{ title, url }] }],
 *   compare: [id, id] | null,
 *   related: [id],          structures to explore next
 *   next: [string],         questions to ask next
 *   about: { units: [id], systems: [id] },   what "it" means in the next question
 * }
 */

// ---------- words ----------

// Looked up with words people type, so these have no inherited keys such as "constructor".
const IRREGULAR = { __proto__: null, testes: 'testis', vertebrae: 'vertebra', ova: 'ovum', calves: 'calf', arteries: 'artery', cavae: 'cava', atria: 'atrium' };
const singular = (w) => IRREGULAR[w] ?? (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && /[^sui]s$/.test(w) ? w.slice(0, -1) : w);
/** Cuts a word down so that "stores", "stored" and "storing" become the same. */
export function stem(word) {
  let w = singular(word);
  const cut = w.replace(/(ing|ed)$/, '');
  if (cut !== w && cut.length > 3) w = cut.replace(/([^ls])\1$/, '$1').replace(/(.*o)ll$/, '$1l');
  return w.length > 4 ? w.replace(/e$/, '').replace(/([^aeiou])y$/, '$1i') : w;
}
const wordsOf = (text) => normalise(text.replace(/[’']s\b/g, '')).split(' ').filter(Boolean);
/** "collar bone", "Collarbone" and "collarbones" share one key. */
const keyOf = (words) => words.map(singular).join('');

const STOP = new Set(`a an the is are was were be been do does did of in on at to for from with by and or as it its that this these those what which who whom where when why how
  can could would will shall should may might must there here i me my mine you your we us our they them their he she his her about tell explain describe show give please know want like
  human humans body person people someone called call name named mean means main much many more most have has had get gets into than then also some any each other so if not no just really
  exactly work works working happen happens thing things something use used using s t d re ve ll one hi hello hey ok thanks question anatomy detail details between both inside within through during
  help helps helping side actually located location function functions role job purpose structure part parts made make up consist consists compare comparison difference differences different differ versus vs
  relate related relationship connection important importance need needs belong belongs responsible involved summarize summary overview find situated position`.split(/\s+/));

/** Everyday words and the ones the texts use. */
const SYNONYMS = [
  'big large', 'bigger larger', 'biggest largest', 'tiny small', 'start begin rise arise originate origin', 'turn rotate', 'produce create release secrete make', 'store hold keep', 'see sight vision visual', 'hear hearing',
  'smell olfactory', 'remember memory memories', 'bend flex', 'straighten extend', 'pee urine', 'poop poo stool feces', 'breathe breath breathing', 'move movement', 'control regulate maintain', 'clean filter',
  'talk speak speech', 'sugar glucose', 'egg eggs ova oocytes', 'baby embryo fetus', 'supply deliver', 'join connect link', 'lift raise', 'voice sound', 'feel touch sensation', 'top upper', 'bottom lower',
  'food meal', 'germs microbes pathogens infection', 'fight defend protect', 'heartbeat rate', 'emotion emotional', 'chew chewing', 'swallow swallowing', 'return drain', 'chest thorax thoracic', 'abdomen abdominal belly',
].map((g) => new Set(g.split(' ').map(stem)));
const meanings = (s) => { const g = SYNONYMS.filter((x) => x.has(s)); return g.length ? g.flatMap((x) => [...x]) : [s]; };

/** Names people use that are neither the catalog name nor the common name of an entry. Several keys mean "all of these". */
export const ALIASES = {
  lung: ['right-lung', 'left-lung'], intestine: ['small-intestine', 'large-intestine'], bowel: ['small-intestine', 'large-intestine'], gut: ['small-intestine', 'large-intestine'],
  'vena cava': ['superior vena cava', 'inferior vena cava'], quadriceps: ['rectus femoris', 'vastus lateralis', 'vastus medialis'], quads: ['rectus femoris', 'vastus lateralis', 'vastus medialis'],
  'small bowel': ['small-intestine'], 'large bowel': ['large-intestine'], colon: ['large-intestine'], rib: ['thoracic-cage'], ribcage: ['thoracic-cage'], sternum: ['body of sternum'], jaw: ['mandible'], jawbone: ['mandible'],
  cheekbone: ['zygomatic bone'], backbone: ['vertebral-column'], spine: ['vertebral-column'], 'spinal column': ['vertebral-column'], vertebra: ['vertebral-column'], pelvis: ['hip bone'], 'vocal cord': ['larynx'], 'vocal fold': ['larynx'],
  achilles: ['calcaneal tendon'], carotid: ['common carotid artery'], jugular: ['internal jugular vein'], hamstring: ['biceps-femoris'], glute: ['gluteus maximus'], pec: ['pectoralis-major'], trap: ['trapezius'],
  calf: ['gastrocnemius'], tummy: ['stomach'], gullet: ['esophagus'], pituitary: ['pituitary gland'], thyroid: ['thyroid'], adrenal: ['adrenal gland'], 'suprarenal gland': ['adrenal gland'], pineal: ['pineal body'],
  'motor cortex': ['precentral gyrus'], 'somatosensory cortex': ['postcentral gyrus'], bronchus: ['bronchial-tree'], tooth: ['teeth'], 'lymph gland': ['lymph-nodes'], 'ductus deferens': ['deferent duct'], fallopian: [],
};
const SYSTEM_NAMES = {
  skeletal: ['skeleton', 'bone'], muscular: ['muscle', 'musculature', 'muscle system'], nervous: ['nerve'], cardiovascular: ['circulatory system', 'circulation', 'blood vessel'], respiratory: ['respiration', 'breathing', 'breathing system'],
  digestive: ['digestion', 'digestive tract', 'alimentary canal'], urinary: ['urinary tract', 'renal system', 'excretory system'], reproductive: ['reproduction'], endocrine: ['hormone', 'gland', 'hormonal system'],
  lymphatic: ['lymph', 'lymph system'], integumentary: [], immune: ['immunity'],
};
/** Kinds of structure that "which …" can ask for, by category. Those with null say nothing about the answer. */
const CLASSES = { __proto__: null, muscle: /^Muscle/, bone: /^Bone/, artery: /^Artery/, vein: /^Vein/, vessel: /^(Artery|Vein)/, nerve: /^Nerve/, organ: null, structure: null, part: null, area: null, region: null, type: null, kind: null };

const MEDICAL = /\b(symptoms?|diagnos\w*|treat(s|ed|ment|ments)?|cures?|cured|medicines?|medications?|drugs? (should|for|to)|pills?|dos(e|es|age)|diseases?|illness\w*|disorders?|syndromes?|cancers?|tumou?rs?|strokes?|heart attacks?|diabet\w+|asthma|arthritis|pneumonia|hepatitis|appendicitis|hypertension|pain|painful|pains|hurts?|hurting|ache[sd]?|aching|sore|swollen|swelling|numbness|bleeding|fractur\w*|broken|broke|sprain\w*|torn|injur(y|ies|ed)|surger(y|ies)|operation|doctor|hospital|emergency|pregnan\w+|sick|fever|vomit\w*|dizzy|die|dying|heal|heals|unwell|poison\w*|overdose\w*|chok(e|ing)|unconscious|suicid\w*|allerg\w*|rash|itch\w*|(can.?t|cannot|can not) (breathe|feel|move|see|hear|swallow|sleep))\b/i;
/** Anatomy that sounds medical, such as "what senses pain". Not when people speak about themselves. */
const HARMLESS = /\b(feels?|senses?|detects?|receptors?|fights?|protects?|defends?)\b/i;
const SELF = /\b(i|my|me|mine)\b/i;
const NUMBER = /\d|\b(two|three|four|five|six|seven|eight|nine|ten|twelve|pair|single|several)\b/i;

const sentences = (text) => text.split(/(?<=\.) (?=[A-Z])/);
const lower = (s) => s[0].toLowerCase() + s.slice(1);
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const isPlural = (title) => /(teeth|nodes)$/i.test(title);

export const EXAMPLES = ['What does the liver do?', 'Which muscle bends the elbow?', 'How are the small and large intestine different?', 'How many bones are in the skull?', 'Summarize the respiratory system', 'Where is the pancreas?'];

// ---------- the assistant ----------

export function createLibrary(catalog) {
  const names = new Map(); // key of a name -> units it stands for
  const rank = (u) => (u.content ? 4 : 0) + (u.kind === 'organ' ? 2 : 0) + (u.side === 'Left' ? 0 : 1);
  for (const u of catalog.units) {
    const common = u.content?.common.replace(/\(.*\)/, '').split(',') ?? [];
    for (const n of [...searchNames(u), ...common]) {
      const k = keyOf(wordsOf(n));
      if (k && !(names.has(k) && rank(names.get(k)[0]) >= rank(u))) names.set(k, [u]);
    }
  }
  for (const [name, keys] of Object.entries(ALIASES)) if (keys.length) names.set(keyOf(wordsOf(name)), keys.map((k) => catalog.resolve(k)));
  const systems = new Map(SYSTEMS.flatMap((s) => [`${s.short} system`, ...SYSTEM_NAMES[s.id]].map((n) => [keyOf(wordsOf(n)), s])));

  /** Finds the structures and systems a text names, longest names first, and the words that are left. */
  function read(text) {
    const words = wordsOf(text.replace(/\b(left|right) and (left|right) (\w+)/gi, '$1 $3 and $2 $3').replace(/\bsmall and large (\w+)/gi, 'small $1 and large $1'));
    const units = []; const found = []; const rest = [];
    for (let i = 0; i < words.length;) {
      let n = Math.min(7, words.length - i);
      let hit = null;
      for (; n > 0; n--) {
        const run = words.slice(i, i + n);
        if (n > 1 && STOP.has(run.at(-1))) continue;
        const k = keyOf(run);
        if (n === 1 && k.length > 6 && !names.has(k) && names.has(k.replace(/e$/, ''))) hit = { units: names.get(k.replace(/e$/, '')) };
        else hit = names.has(k) ? { units: names.get(k) } : systems.has(k) ? { system: systems.get(k) } : null;
        if (hit) break;
      }
      if (hit?.units) {
        const side = /^(left|right)$/.test(words[i]) ? null : words[i - 1];
        const chosen = /^(left|right)$/.test(side ?? '') ? hit.units.map((u) => catalog.resolve(u.contentKey ?? u.id, side === 'left' ? 'Left' : 'Right') ?? u) : hit.units;
        if (chosen !== hit.units && chosen[0].side) rest.pop();
        const sided = chosen !== hit.units || /^(left|right)$/.test(words[i]);
        for (const u of chosen) if (!units.some((x) => x.unit === u)) units.push({ unit: u, sided });
      } else if (hit) {
        if (!found.includes(hit.system)) found.push(hit.system);
      } else rest.push(words[i]);
      i += hit ? n : 1;
    }
    const content = (ws) => ws.filter((w) => !STOP.has(w)).map(stem);
    return { words, units, systems: found, all: content(words), rest: content(rest) };
  }

  // Every sentence of every entry and system, with the words it contains.
  const passages = [];
  const passage = (owner, field, text, whole) => passages.push({ owner, field, text, has: new Set(wordsOf(text).map(stem)), whole });
  const written = [...new Map(catalog.units.filter((u) => u.content).sort((a, b) => rank(b) - rank(a)).map((u) => [u.contentKey, u]).reverse()).values()];
  for (const u of written) {
    const c = u.content;
    const whole = new Set(wordsOf([u.name, c.common, c.description, ...c.functions, c.location, c.structure, c.note].filter(Boolean).join(' ')).map(stem));
    const add = (field, text) => text && sentences(text).forEach((s) => passage({ unit: u }, field, s, whole));
    add('Summary', c.description); c.functions.forEach((f) => passage({ unit: u }, 'Functions', f, whole)); add('Location', c.location); add('Structure', c.structure); add('Good to know', c.note);
  }
  for (const s of SYSTEMS) {
    const whole = new Set(wordsOf(`${s.name} ${s.summary} ${s.overview} ${s.relations} ${s.missing ?? ''}`).map(stem));
    const add = (field, text) => text && sentences(text).forEach((t) => passage({ system: s }, field, t, whole));
    add('Summary', s.summary); add('Overview', s.overview); add('Links with other systems', s.relations); add('What the model leaves out', s.missing);
  }
  const rarity = (options) => Math.log(1 + passages.length / (1 + passages.filter((p) => options.some((o) => p.has.has(o))).length));

  /** Passages that contain most of the wanted words, best first. Rare words count more. Words found elsewhere in the entry count half. `phrase` is preferred word for word. */
  function search(stems, { only = () => true, number = false, least = 0.6, phrase = null } = {}) {
    const wanted = [...new Set(stems)].map(meanings).map((options) => ({ options, weight: rarity(options) }));
    const total = wanted.reduce((n, w) => n + w.weight, 0);
    if (!total) return [];
    return passages.filter((p) => only(p.owner, p) && (!number || NUMBER.test(p.text)))
      .map((p) => {
        const here = wanted.reduce((n, w) => n + (w.options.some((o) => p.has.has(o)) ? w.weight : 0), 0);
        const near = wanted.reduce((n, w) => n + (w.options.some((o) => p.whole.has(o)) ? w.weight : 0), 0);
        return { ...p, fit: here / total >= 0.4 ? (here + near) / 2 / total + (phrase && ` ${normalise(p.text)} `.includes(` ${phrase} `) ? 0.1 : 0) : 0, size: p.has.size };
      })
      .filter((p) => p.fit >= least)
      .sort((a, b) => b.fit - a.fit || (b.owner.unit?.kind === 'organ') - (a.owner.unit?.kind === 'organ') || a.size - b.size);
  }

  // ---------- putting an answer together ----------

  const titleOf = (unit, sided) => (sided || /^(left|right)-/.test(unit.contentKey ?? '') ? unit.name : unit.name.replace(/^(left|right) (.)/i, (_, s, c) => c.toUpperCase()));
  const FIELDS = { Summary: 'description', Functions: 'functions', Location: 'location', Structure: 'structure', 'Good to know': 'note' };
  const quoteUnit = ({ unit, sided }, fields) => ({
    unit: unit.id, system: null, title: titleOf(unit, sided), refs: unit.content ? catalog.references(unit) : [],
    parts: fields.map((f) => ({ field: f, text: [unit.content?.[FIELDS[f]] ?? []].flat() })).filter((p) => p.text.length),
  });
  const quoteSystem = (s, fields = ['Overview', 'Links with other systems']) => ({
    unit: null, system: s.id, title: s.name, refs: s.refs.map((r) => REFERENCES[r]),
    parts: [['Overview', s.overview], ['Links with other systems', s.relations], ['What the model leaves out', s.missing]].filter(([f, t]) => t && fields.includes(f)).map(([field, text]) => ({ field, text: [text] })),
  });
  /** Groups passages by the entry they come from, four entries at most. */
  function quotePassages(hits, sidedOf = () => false) {
    const byOwner = new Map();
    for (const p of hits) {
      const o = p.owner.unit ?? p.owner.system;
      if (byOwner.size === 4 && !byOwner.has(o)) continue;
      if (!byOwner.has(o)) byOwner.set(o, p.owner.unit ? { ...quoteUnit({ unit: o, sided: sidedOf(o) }, []) } : { ...quoteSystem(o, []) });
      const { parts } = byOwner.get(o);
      const same = parts.find((x) => x.field === p.field);
      if (same) same.text.push(p.text); else parts.push({ field: p.field, text: [p.text] });
    }
    return [...byOwner.values()];
  }

  const the = (title) => (/^(C\d|[A-Z]{2})/.test(title) ? title : `the ${lower(title)}`);
  function followUps(quotes, fields) {
    const q = quotes.find((x) => x.unit);
    if (q?.title.includes(' and ')) return [`Compare the ${lower(q.title)}`];
    if (!q) {
      const s = systemById[quotes[0]?.system];
      return s ? s.key.slice(0, 3).map((k) => { const t = titleOf(catalog.resolve(k), false); return `What ${isPlural(t) ? 'do' : 'does'} ${the(t)} do?`; }) : [];
    }
    const unit = catalog.get(q.unit);
    if (!unit.content) return [];
    const many = isPlural(q.title);
    const other = catalog.related(unit).find((u) => u.content && u.system === unit.system && categoryOf(u) === categoryOf(unit));
    return [
      !fields.includes('Functions') && `What ${many ? 'do' : 'does'} ${the(q.title)} do?`,
      !fields.includes('Location') && `Where ${many ? 'are' : 'is'} ${the(q.title)}?`,
      !fields.includes('Structure') && unit.content.structure && `What ${many ? 'are' : 'is'} ${the(q.title)} made of?`,
      other && quotes.length < 2 && `Compare ${the(q.title)} and ${the(titleOf(other, false))}`,
    ].filter(Boolean).slice(0, 3);
  }

  function reply(kind, text, quotes = [], extra = {}) {
    const units = quotes.filter((q) => q.unit).map((q) => catalog.get(q.unit));
    const shown = units.flatMap((u) => (u.content ? catalog.related(u) : catalog.neighbours(u))).concat(quotes.filter((q) => q.system).flatMap((q) => systemById[q.system].key.map((k) => catalog.resolve(k))));
    return {
      kind, text, quotes, compare: null, related: [...new Set(shown)].filter((u) => u && !units.includes(u)).slice(0, 6).map((u) => u.id),
      next: followUps(quotes, quotes.flatMap((q) => q.parts.map((p) => p.field))),
      about: { units: units.map((u) => u.id), systems: quotes.filter((q) => q.system).map((q) => q.system) }, ...extra,
    };
  }

  const CLOSEST = 'The texts of this app do not answer that directly. This is the closest they come.';
  const unwritten = (units) => {
    const u = units[0];
    const where = systemById[u.unit.system].name.toLowerCase();
    return reply('closest', `The model includes ${the(titleOf(u.unit, u.sided))}, in the ${where}, but no description has been written for it yet.`, units.map((x) => quoteUnit(x, [])));
  };

  /** Structures: what the question asks about them decides which part of the entry is quoted. */
  function aboutUnits(asked, units, { number, counted, measure, intents }) {
    const rest = intents.includes('Structure') ? asked.rest.filter((w) => w !== 'layer') : asked.rest;
    const known = units.filter((u) => u.unit.content);
    if (!known.length) return unwritten(units);
    const mine = (o) => known.some((k) => k.unit.contentKey === o.unit?.contentKey && o.unit);
    const sidedOf = (o) => known.find((k) => k.unit.contentKey === o.contentKey)?.sided;
    const own = (hits) => quotePassages(hits.slice(0, 3), sidedOf);

    if (number) {
      const hits = search([...asked.rest, ...counted], { only: mine, number: true, least: 0.45 });
      if (hits.length) return reply('answer', '', own(hits.filter((h) => h.fit > hits[0].fit - 0.05)));
      return reply('closest', 'The texts of this app do not give that number. This is what they say.', known.slice(0, 3).map((u) => quoteUnit(u, ['Summary', 'Structure'])));
    }
    const fields = intents.length ? intents : ['Summary', 'Functions', 'Location'];
    if (rest.length && !intents.length) {
      const hits = search(rest, { only: mine });
      if (hits.length) return reply(measure ? 'closest' : 'answer', measure ? CLOSEST : '', own(hits.filter((h) => h.fit > hits[0].fit - 0.05)));
      const elsewhere = measure ? null : find(asked.all, { least: 0.7, naming: known.map((k) => k.unit).slice(0, 1) });
      if (elsewhere) return elsewhere;
      return reply('closest', CLOSEST, known.slice(0, 3).map((u) => quoteUnit(u, fields)));
    }
    const quotes = known.slice(0, 3).map((u) => { const q = quoteUnit(u, fields); return q.parts.length ? q : quoteUnit(u, ['Summary']); });
    const missing = fields.length === 1 && quotes.some((q) => q.parts[0].field !== fields[0]);
    const covered = !rest.length || known.some((u) => search(rest, { only: (o) => o.unit?.contentKey === u.unit.contentKey, least: 0.3 }).length);
    return reply(missing || !covered ? 'closest' : 'answer', missing || !covered ? CLOSEST : '', merge(quotes));
  }

  /** The right and the left of a pair often say the same. Say it once. */
  const merge = (quotes) => (quotes.length === 2 && JSON.stringify(quotes[0].parts) === JSON.stringify(quotes[1].parts)
    ? [{ ...quotes[0], title: `${quotes[0].title} and ${lower(quotes[1].title)}` }] : quotes);

  const namedIn = new Map(); // text -> the entries it names, worked out once
  function mentions(text, unit) {
    if (!namedIn.has(text)) namedIn.set(text, new Set(read(text).units.map((x) => x.unit.contentKey)));
    return !!unit.contentKey && namedIn.get(text).has(unit.contentKey);
  }
  const mentioning = (a, b) => passages.filter((p) => p.owner.unit?.contentKey === a.contentKey && a.contentKey && mentions(p.text, b));

  function relate(units) {
    const [a, b] = units;
    if (!b) {
      const near = passages.filter((p) => p.owner.unit && p.owner.unit.contentKey !== a.unit.contentKey && mentions(p.text, a.unit));
      return a.unit.content ? reply('answer', '', [quoteUnit(a, ['Location']), ...quotePassages(near)].slice(0, 4)) : unwritten(units);
    }
    const hits = [...mentioning(a.unit, b.unit), ...mentioning(b.unit, a.unit)].slice(0, 4);
    if (hits.length) return reply('answer', '', quotePassages(hits, (o) => units.find((u) => u.unit.contentKey === o.contentKey)?.sided));
    const linked = catalog.related(a.unit).includes(b.unit) || catalog.related(b.unit).includes(a.unit);
    return reply('closest', `No text of this app says how ${the(titleOf(a.unit, a.sided))} and ${the(titleOf(b.unit, b.sided))} are connected${linked ? ', but their entries list each other as related' : ''}.`,
      units.slice(0, 2).map((u) => quoteUnit(u, ['Summary', 'Location'])), { compare: [a.unit.id, b.unit.id] });
  }

  function contrast(units) {
    const pair = units.slice(0, 2);
    const quotes = pair.map((u, i) => {
      const other = pair[1 - i].unit;
      const note = u.unit.content?.note;
      const q = quoteUnit(u, ['Summary', 'Functions']);
      if (note && (mentions(note, other) || (u.unit.side && other.side && /\b(left|right)\b/.test(note)))) q.parts.push({ field: 'Good to know', text: [note] });
      return q;
    });
    const none = pair.filter((u) => !u.unit.content);
    return reply(none.length ? 'closest' : 'answer', none.length ? `No description has been written yet for ${list(none.map((u) => the(titleOf(u.unit, u.sided))))}.` : '', quotes, { compare: pair.map((u) => u.unit.id), next: [] });
  }

  /** Looks through all entries. `naming` holds structures that the passage itself has to name. */
  function find(stems, { only, category, naming = [], ...how } = {}) {
    const hits = search(stems, { ...how, only: (o) => (!category || (o.unit && category.test(categoryOf(o.unit)))) && (!only || only(o)) }).filter((p) => naming.every((u) => mentions(p.text, u)));
    if (!hits.length) return null;
    // One common word that many texts contain does not say what was asked.
    // And a word that no text contains means that part of the question stays open.
    const vague = (new Set(stems).size === 1 && hits.length > 6) || stems.some((x) => !meanings(x).some((m) => known.has(m)));
    const best = hits.filter((h) => h.fit > hits[0].fit - 0.08);
    if (vague) best.sort((a, b) => !!b.owner.system - !!a.owner.system);
    return reply(vague ? 'closest' : 'answer', vague ? CLOSEST : '', quotePassages(best.slice(0, 6)));
  }

  // Words worth suggesting when one is misspelled.
  const vocabulary = [...new Set([...written.flatMap((u) => [...searchNames(u), normalise(u.content.common)]), ...SYSTEMS.map((s) => normalise(s.short)), ...Object.keys(ALIASES)].flatMap((n) => n.split(' ')).filter((w) => w.length > 3))];
  const known = new Set([...passages.flatMap((p) => [...p.has]), ...vocabulary.map(stem)]);
  function respell(question) {
    let changed = false;
    const text = question.replace(/[a-z]{5,}/gi, (word) => {
      const w = word.toLowerCase();
      if (STOP.has(w) || known.has(stem(w))) return word;
      const best = vocabulary.map((v) => [distance(w, v), v]).sort((a, b) => a[0] - b[0])[0];
      if (best[0] > (w.length > 7 ? 2 : 1)) return word;
      changed = true;
      return best[1];
    });
    return changed ? text : null;
  }

  function answer(question, about = { units: [], systems: [] }) {
    const asked = read(question);
    const q = ` ${normalise(question)} `;
    const pronoun = /\b(it|its|they|them|their|this|that one|these|those)\b/.test(q);
    let { units, systems: named } = asked;
    const { rest } = asked;

    if (MEDICAL.test(question) && (SELF.test(question) || !HARMLESS.test(question))) {
      return reply('medical', 'That is a question for a health professional. HUMAN AI explains anatomy. It cannot judge symptoms, name a disease or suggest a treatment. If it is urgent, call your local emergency number.',
        units.filter((u) => u.unit.content).slice(0, 1).map((u) => quoteUnit(u, ['Summary'])));
    }
    if (/\b(who|what) are you\b|\bwhat can (you|i) (do|ask)\b|\bhow do you work\b|^\s*(hi|hello|hey|help)\s*$/.test(q)) {
      return reply('about', 'Ask what a structure does, where it is or what it is made of. Ask for two to be compared, or for a system to be summarized. Answers are quoted from the written entries of this app, with the textbook chapter behind them.', [], { next: EXAMPLES.slice(0, 3), about });
    }

    const comparing = /\b(compare|comparison|differ\w*|versus|vs|similar\w*|in common|distinguish|or|\w+er than)\b/.test(q);
    const relating = /\b(relat\w+|connect\w*|together|link\w*|attach\w*|join\w*|next to|near|beside|affect\w*)\b/.test(q);
    // "it" means what the last answer was about.
    if (!named.length && ((!units.length && (pronoun || !rest.length)) || (units.length < 3 && pronoun && (comparing || relating)))) {
      const last = about.units.map((id) => ({ unit: catalog.get(id), sided: false })).filter((x) => x.unit && !units.some((u) => u.unit === x.unit));
      units = units.length ? [...last.slice(0, 1), ...units] : last;
      if (!units.length) named = about.systems.map((id) => systemById[id]).filter(Boolean);
    }

    const number = /\bhow many\b|\bnumber of\b/.test(q);
    const measure = /\bhow (big|long|large|heavy|tall|wide|thick|much|fast|old|deep|small)\b/.test(q);
    const phrase = normalise(question).split(' ').slice(-3).join(' ');
    const counted = [...(q.match(/\bhow many (.+?) (do|does|did|are|is|has|have|in|can|make)\b/)?.[1] ?? '').matchAll(/\w+/g)].map(([w]) => stem(w));
    const asks = [
      ['Functions', /\bwhat (do|does|did) .* do\b|\bhow (do|does) .* work\b(?! together)|\bfunctions?\b|\brole\b|\bjob\b|\bpurpose\b|\bimportant\b|\bwhy do (we|i|humans|people) (have|need)\b|\bwhat (is|are) .* for\b|\bused for\b|\b(what|which) (\w+ ){1,2}(do|does) .* (make|release|produce|secrete)\b/],
      ['Location', /\bwhere\b|\blocat\w+|\bposition\b|\bsituated\b|\b(left|right|which|what) side\b/],
      ['Structure', /\bhow (do|does) .* work\b(?! together)|\bmade (up )?of\b|\bstructures?\b|\b(what|which) .*\bparts?\b.* (of|in|does|do)\b|\bparts of\b|\blayers?\b|\bconsists?\b|\bcomposed\b|\binside\b|\bdivided\b/],
    ];
    const intents = asks.filter(([, pattern]) => pattern.test(q)).map(([field]) => field);

    // "Which muscle bends the elbow?", "What stores bile?": the answer is what the question does not name.
    const subject = /^ (what|which)\b(?! (is|are|was|were|does|do|did|can|side)\b)/.test(q) && !/^ (what|which) (\w+ ){1,2}(does|do|is|are) (the|a|an|my|our) /.test(q);
    const askedFor = q.match(/^ (?:what|which) (\w+)/)?.[1];
    if (subject && !number && !comparing) {
      const sort = singular(askedFor ?? '');
      const stems = asked.words.filter((w, i) => !STOP.has(w) && !(i < 3 && singular(w) in CLASSES)).map(stem);
      const naming = units.map((u) => u.unit).filter((u) => u.contentKey);
      const [whole] = naming;
      const category = CLASSES[sort];
      const hit = sort === 'system' ? find(stems.filter((x) => x !== 'system'), { only: (o) => !!o.system })
        : whole && /\b(parts?|areas?|regions?) of\b/.test(q) ? find(rest, { only: (o) => o.unit?.system === whole.system && o.unit.contentKey !== whole.contentKey })
          : (naming.length && find(stems, { category, naming, phrase, least: 0.5 })) || find(stems, { category, phrase, least: naming.length ? 0.75 : 0.6 });
      if (hit) return hit;
    }

    if (units.length && /\b(which|what) (\w+ )?systems?\b/.test(q)) {
      const { unit, sided } = units[0];
      const all = [unit.system, ...unit.also].map((id) => systemById[id]);
      const t = titleOf(unit, sided);
      return reply('answer', `${the(t).replace(/^t/, 'T')} ${isPlural(t) ? 'belong' : 'belongs'} to ${list(all.map((s) => `the ${s.name.toLowerCase()}`))}.`, all.slice(0, 3).map((s) => ({ ...quoteSystem(s, []), parts: [{ field: 'Summary', text: [s.summary] }] })), { next: unit.content ? followUps([quoteUnit(units[0], [])], ['Structure']) : [], about: { units: [unit.id], systems: [] } });
    }
    if (units.length > 1 && comparing) return contrast(units);
    // "The lungs" are two structures but one subject.
    const twins = units.length === 2 && new Set(units.map((u) => (u.unit.contentKey ?? u.unit.id).replace(/^(left|right)-/, ''))).size === 1;
    if (units.length && relating && rest.every((w) => /^(connect|attach|affect|join|link|beside|near|next)/.test(w))) return relate(twins ? units.slice(0, 1) : units);
    if (units.length > 1 && !twins && !intents.length && !number) return rest.length && !relating ? find(asked.all, { phrase, least: 0.75 }) ?? relate(units) : relate(units);
    if (units.length) return aboutUnits(asked, units, { number, counted, measure, intents });

    const { all } = asked;
    if (named.length) {
      if (named.length > 1 && comparing) return reply('answer', '', named.slice(0, 2).map((s) => quoteSystem(s, ['Overview'])), { next: [] });
      const own = (o) => named.includes(o.system);
      if (number) { const hit = find(all, { number, only: own }) ?? find(all, { number }); if (hit) return hit; }
      if (!rest.length && !number) return reply('answer', '', named.slice(0, 2).map((s) => quoteSystem(s)));
      if (rest.every((w) => /^(organ|list|includ|contain|gland|bone|muscl|vessel)$/.test(w))) {
        const [s] = named;
        return reply('answer', `The main structures of the ${s.name.toLowerCase()} here are ${list(s.key.map((k) => the(titleOf(catalog.resolve(k), false))))}.`, [quoteSystem(s, ['Overview'])]);
      }
      // "The bones of the hand" can only be answered with bones.
      const category = CLASSES[asked.words.map(singular).find((w) => CLASSES[w])];
      return find(rest, { only: own }) ?? find(category ? rest : all, { category }) ?? find(all, { only: (o) => !!o.system }) ?? reply('closest', CLOSEST, named.slice(0, 1).map((s) => quoteSystem(s, ['Overview'])));
    }
    // Two things that have no entry are only compared by a sentence that names both.
    const hit = comparing ? find(all, { only: (o) => !!o.system, least: 0.95 }) ?? find(all, { least: 0.95 }) : find(all, { number, phrase });
    if (hit && measure) return { ...hit, kind: 'closest', text: CLOSEST };
    if (hit) return hit;
    const better = respell(question);
    if (better) return reply('spelling', 'I do not know that word. Did you mean this?', [], { next: [better], about });
    return reply('unknown', 'The texts of this app do not answer that. Name a structure or a system, in English, by its everyday or anatomical name.', [], { next: EXAMPLES.slice(0, 3), about });
  }

  /** Questions to begin with when someone arrives from a structure. */
  const starters = (unit) => followUps([quoteUnit({ unit, sided: false }, [])], []);

  return { answer, starters };
}

/** Edits needed to turn one word into the other. Two swapped letters count as one edit. */
function distance(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}
