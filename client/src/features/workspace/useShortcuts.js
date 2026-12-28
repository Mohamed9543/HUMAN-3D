import { useEffect } from 'react';
import { PRESETS } from '@/engine/framing';
import { useAtlas } from '@/store/useAtlas';

export function toggleFullscreen(root) {
  if (document.fullscreenElement) document.exitFullscreen();
  else root.current?.requestFullscreen?.().catch(() => {});
}

export function useShortcuts({ catalog, root, camera, onSearch }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      const s = useAtlas.getState();
      const presets = Object.keys(PRESETS);
      const actions = {
        '/': onSearch,
        r: s.reset,
        i: () => (s.selected || s.isolated) && catalog.get(s.selected)?.available !== false && s.isolate(s.selected),
        h: () => catalog.get(s.selected)?.available && s.hide(catalog, s.selected),
        x: s.toggleXray,
        l: s.toggleLabels,
        c: () => (s.section ? s.closeCut() : s.cut(catalog, 'coronal')),
        f: () => toggleFullscreen(root),
        Escape: () => s.select(null),
        '+': () => camera.current?.zoom(0.8),
        '=': () => camera.current?.zoom(0.8),
        '-': () => camera.current?.zoom(1.25),
        ...Object.fromEntries(presets.map((id, i) => [String(i + 1), () => s.look({ type: 'preset', id })])),
      };
      const run = actions[e.key] ?? actions[e.key.toLowerCase()];
      if (!run) return;
      e.preventDefault();
      run();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [catalog, root, camera, onSearch]);
}
