import { createLibrary } from './ask';

/*
 * What the HUMAN AI page talks to. A provider has one method:
 *   ask({ question, about, catalog }) -> Promise<answer>, in the shape described in ask.js.
 * To use an outside service, add a provider that calls this app's own server and return it here.
 * The key of that service belongs on the server, never in this file.
 */

const libraries = new WeakMap();
export function libraryOf(catalog) {
  if (!libraries.has(catalog)) libraries.set(catalog, createLibrary(catalog));
  return libraries.get(catalog);
}

export const assistant = {
  ask: async ({ question, about, catalog }) => libraryOf(catalog).answer(question, about),
};
