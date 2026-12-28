import { useEffect, useState, useSyncExternalStore } from 'react';
import { loadCatalog } from './catalog';

export function useMediaQuery(query) {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(query).matches,
  );
}

/** Names the tab while a page is open. */
export function useTitle(name) {
  useEffect(() => {
    document.title = `${name} | HUMAN 3D`;
    return () => { document.title = 'HUMAN 3D | Interactive human anatomy'; };
  }, [name]);
}

/** { catalog, error, retry } */
export function useCatalog() {
  const [state, set] = useState({ catalog: null, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadCatalog().then((catalog) => live && set({ catalog, error: null }), (error) => live && set({ catalog: null, error }));
    return () => { live = false; };
  }, [attempt]);
  return { ...state, retry: () => setAttempt((n) => n + 1) };
}

let webgl;
export function hasWebGL() {
  webgl ??= !!document.createElement('canvas').getContext('webgl2');
  return webgl;
}
