import { describe, expect, it } from 'vitest';
import { CONTENT } from '@/data/content';
import { SYSTEMS } from '@/data/systems';
import { createLibrary, EXAMPLES, stem } from '@/lib/ask';
import { catalog } from '../catalog';

const library = createLibrary(catalog);
const ask = (q, about) => library.answer(q, about);
const titles = (a) => a.quotes.map((q) => q.title);
const said = (a) => a.quotes.flatMap((q) => q.parts.flatMap((p) => p.text)).join(' ');
/** Asks one question after another, as in a conversation. */
const talk = (...questions) => questions.reduce((a, q) => ask(q, a?.about), null);

describe('questions about one structure', () => {
  it.each([
    ['What does the liver do?', 'Liver', 'Functions'],
    ['Where is the pancreas?', 'Pancreas', 'Location'],
    ['What are the kidneys made of?', 'Kidney', 'Structure'],
    ['Tell me about the collar bone', 'Clavicle', 'Summary'],
    ['What is the stomache?', 'Stomach', 'Summary'],
    ['What hormone does the thyroid release?', 'Thyroid gland', 'Functions'],
    ['What are the layers of the skin?', 'Skin', 'Structure'],
    ['Is the liver on the left side?', 'Liver', 'Location'],
    ['Which side is the liver on?', 'Liver', 'Location'],
  ])('%s', (q, title, field) => {
    const a = ask(q);
    expect(a.kind).toBe('answer');
    expect(a.quotes[0].title).toBe(title);
    expect(a.quotes[0].parts[0].field).toBe(field);
    expect(a.quotes[0].refs.length).toBeGreaterThan(0);
  });

  it('answers both halves of a question', () => expect(ask('What does the cerebellum do and where is it?').quotes[0].parts.map((p) => p.field)).toEqual(['Functions', 'Location']));
  it('keeps left and right apart', () => expect(ask('Where is the left femur?').quotes[0].unit).toBe(catalog.resolve('femur', 'Left').id));
  it('says the same for both lungs only once', () => expect(titles(ask('What do the lungs do?'))).toEqual(['Right lung and left lung']));
  it('names the systems a structure belongs to', () => expect(ask('Which system does the pancreas belong to?').text).toBe('The pancreas belongs to the digestive system and the endocrine system.'));
});

describe('questions whose answer is a structure', () => {
  it.each([
    ['Which muscle bends the elbow?', 'Biceps brachii'],
    ['Which organ stores bile?', 'Gallbladder'],
    ['Which gland releases insulin?', 'Pancreas'],
    ['What is the longest bone in the body?', 'Femur'],
    ['What is the largest artery?', 'Aorta'],
    ['Which part of the brain controls balance?', 'Cerebellum'],
    ['which part of the brain is responsible for memory', 'Hippocampus'],
    ['What part of the brain processes vision?', 'Occipital lobe'],
    ['What connects the kidneys to the bladder?', 'Ureter'],
    ['Which nerve carries visual signals?', 'Optic nerve'],
    ['What supplies blood to the brain?', 'Internal carotid artery'],
    ['Which system fights infection?', 'Immune system'],
    ['Which receptors sense pain?', 'Skin'],
    ['What separates the chest from the abdomen?', 'Diaphragm'],
    ['What are the bones of the leg?', 'Tibia'],
  ])('%s', (q, title) => {
    const a = ask(q);
    expect(a.kind).toBe('answer');
    expect(titles(a)).toContain(title);
  });

  it.each([
    ['How many bones are in the human body?', '206'],
    ['How many bones are in the skull?', '22 bones'],
    ['How many teeth do adults have?', '32 teeth'],
    ['How many ribs do we have?', '12 pairs of ribs'],
    ['How many lobes does the right lung have?', 'three lobes'],
  ])('%s', (q, words) => {
    const a = ask(q);
    expect(a.kind).toBe('answer');
    expect(said(a)).toContain(words);
  });
});

describe('two structures, and systems', () => {
  it('sets two side by side', () => {
    const a = ask('How are the small and large intestine different?');
    expect(titles(a)).toEqual(['Small intestine', 'Large intestine']);
    expect(a.compare).toHaveLength(2);
    expect(said(a)).toContain('small because of its diameter');
  });
  it('quotes what links two structures', () => expect(said(ask('How is the stomach connected to the esophagus?'))).toContain('connects the pharynx to the stomach'));
  it('admits when no text links them', () => {
    const a = ask('How is the patella related to the tongue?');
    expect(a.kind).toBe('closest');
    expect(a.text).toMatch(/^No text of this app says how/);
  });
  it('summarizes a system', () => {
    const a = ask('Summarize the respiratory system');
    expect(a.quotes[0]).toMatchObject({ system: 'respiratory', unit: null });
    expect(a.related.length).toBeGreaterThan(0);
  });
  it('compares two systems', () => expect(ask('Compare the nervous system and the endocrine system').quotes.map((q) => q.system)).toEqual(['nervous', 'endocrine']));
});

describe('follow-up questions', () => {
  it('knows what "it" is', () => expect(said(talk('heart', 'where is it'))).toContain('mediastinum'));
  it('compares "it" with something else', () => expect(titles(talk('heart', 'compare it with the liver'))).toEqual(['Heart', 'Liver']));
  it('keeps the subject after a question it could not answer', () => expect(titles(talk('heart', 'what is the capital of France', 'where is it'))).toEqual(['Heart']));
});

describe('what it does not know', () => {
  it.each(['What is the capital of France?', 'Why is the sky blue?', 'Tell me a joke', '????', '', 'où est le coeur', 'constructor', '__proto__'])('has no answer to "%s"', (q) => {
    const a = ask(q);
    expect(a.kind).toBe('unknown');
    expect(a.quotes).toEqual([]);
    expect(a.next.length).toBeGreaterThan(0);
  });
  it.each(['How long is the small intestine?', 'How big is the liver?', 'How many chambers does the heart have?', 'Who discovered the heart?', 'Which animals have two hearts?', 'How does smoking affect the lungs?', 'What does blood do?', 'What are the bones of the hand?'])('says that the texts do not answer "%s"', (q) => {
    const a = ask(q);
    expect(a.kind).toBe('closest');
    expect(a.text).toMatch(/do not (answer|give)/);
  });
  it('does not credit one structure with the work of another', () => expect(ask('Does the liver pump blood?').kind).toBe('closest'));
  it('offers the right spelling and waits', () => {
    const a = ask('what does the esophogus do');
    expect(a).toMatchObject({ kind: 'spelling', quotes: [], next: ['what does the esophagus do'] });
  });
  it('says so when a structure has a model but no text', () => {
    const a = ask('What does the gracilis do?');
    expect(a.kind).toBe('closest');
    expect(a.text).toContain('no description has been written');
    expect(a.quotes[0]).toMatchObject({ parts: [], refs: [] });
  });
});

describe('medical questions', () => {
  it.each([
    'What are the symptoms of a heart attack?', 'my knee hurts what should i do', 'what drugs should I take for my liver', 'How do I treat a broken arm?', 'Do I have cancer?', 'I feel pain in my chest',
    'Is my liver diseased or do I have hepatitis?', 'What dose of ibuprofen is safe?', "I can't breathe", 'I can’t feel my arm', 'my child swallowed poison', 'What can I do about chest pain?',
  ])('sends "%s" to a health professional', (q) => {
    const a = ask(q);
    expect(a.kind).toBe('medical');
    expect(a.text).toContain('health professional');
    expect(a.text).toContain('emergency number');
  });
});

it('explains itself when asked, and only then', () => {
  for (const q of ['help', 'Hello', 'What can you do?', 'Who are you?']) expect(ask(q).kind, q).toBe('about');
  for (const q of ['Which muscles help breathing?', 'Which muscle helps you breathe?']) {
    expect(ask(q).kind, q).toBe('answer');
    expect(said(ask(q)), q).toContain('diaphragm');
  }
});

describe('honesty', () => {
  const texts = new Set([
    ...Object.values(CONTENT).flatMap((c) => [c.description, ...c.functions, c.location, c.structure, c.note]),
    ...SYSTEMS.flatMap((s) => [s.summary, s.overview, s.relations, s.missing]),
  ].filter(Boolean));
  const all = [...texts];
  const units = catalog.units.filter((u) => u.content);

  it('quotes word for word, whatever is asked, and always with a source', () => {
    const questions = [...EXAMPLES, ...units.flatMap((u) => [u.name, `What does the ${u.name} do?`, `Where is the ${u.name}?`, `What is the ${u.name} related to?`, `Compare the ${u.name} and the heart`]), ...SYSTEMS.flatMap((s) => [s.name, `What are the main organs of the ${s.name}?`])];
    for (const q of questions) {
      for (const quote of ask(q).quotes) {
        if (!quote.parts.length) continue;
        expect(quote.refs.length, q).toBeGreaterThan(0);
        for (const t of quote.parts.flatMap((p) => p.text)) expect(texts.has(t) || all.some((x) => x.includes(t)), `${q}: ${t}`).toBe(true);
      }
    }
  });

  it('finds every written entry by its own name and by its common name', () => {
    for (const u of units) {
      expect(ask(`Where is the ${u.name}?`).quotes.map((q) => catalog.get(q.unit)?.contentKey), u.name).toContain(u.contentKey);
      const common = u.content.common.replace(/\(.*\)/, '').split(',')[0];
      expect(ask(`Where is the ${common}?`).quotes.length, common).toBeGreaterThan(0);
    }
  });

  it('only suggests questions it can answer', () => {
    const next = new Set([...EXAMPLES, ...units.flatMap((u) => [...library.starters(u), ...ask(u.name).next]), ...SYSTEMS.flatMap((s) => ask(s.name).next)]);
    for (const q of next) expect(ask(q).kind, q).toBe('answer');
  });
});

it('treats the forms of a word as one', () => {
  for (const [a, b] of [['stores', 'stored'], ['regulates', 'regulating'], ['arteries', 'artery'], ['controls', 'controlled'], ['vertebrae', 'vertebra'], ['bodies', 'body']]) expect(stem(a)).toBe(stem(b));
});
