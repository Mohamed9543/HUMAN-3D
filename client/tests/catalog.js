import { readFileSync } from 'node:fs';
import { createCatalog } from '@/lib/catalog';

/** The catalog that ships with the app, so tests fail when the assets and the content drift apart. */
export const catalog = createCatalog(JSON.parse(readFileSync('public/models/catalog.json', 'utf8')));
export const indexOf = (name) => catalog.structures.findIndex((s) => s.name === name);
