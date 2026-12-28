import { FlipHorizontal2, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PLANES, rangeOf } from '@/lib/section';
import { useAtlas } from '@/store/useAtlas';

/** Controls of the section plane. Mounted only while a section is open. */
export function SectionPanel({ catalog, section }) {
  const partial = useAtlas((s) => Object.values(s.systems).some((mode) => mode !== 'solid') || !!s.isolated);
  const { cut, moveCut, flipCut, closeCut, showEverySystem } = useAtlas.getState();
  const { name, ends } = PLANES[section.plane];
  const [from, to] = rangeOf(section.plane, catalog.bounds);
  const percent = Math.round(((section.at - from) / (to - from)) * 100);
  return (
    <div className="absolute inset-x-2 bottom-[4.75rem] flex justify-center" data-testid="section">
      <div className="w-full max-w-md rounded-xl border bg-panel/90 p-2.5 shadow-xl shadow-black/30 backdrop-blur-sm" role="group" aria-label="Section plane">
        <div className="flex items-center gap-1">
          <div className="flex min-w-0 flex-1 gap-0.5" role="group" aria-label="Plane">
            {Object.entries(PLANES).map(([id, p]) => (
              <button
                key={id} type="button" aria-pressed={section.plane === id} onClick={() => cut(catalog, id)}
                className="h-9 rounded-md px-2 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-pressed:bg-primary/15 aria-pressed:text-primary sm:px-3"
              >
                {p.name}
              </button>
            ))}
          </div>
          <Button size="icon" variant="ghost" onClick={() => flipCut(catalog)} aria-pressed={section.flip} aria-label="Cut from the other side" title="Cut from the other side"><FlipHorizontal2 /></Button>
          <Button size="icon" variant="ghost" onClick={() => cut(catalog, section.plane)} aria-label="Reset the section" title="Reset the section"><RotateCcw /></Button>
          <Button size="icon" variant="ghost" onClick={closeCut} aria-label="Close the section" title="Close the section"><X /></Button>
        </div>
        <label className="mt-1 flex items-center gap-3 px-1 text-[13px] text-muted-foreground">
          <span className="w-9">{ends[0]}</span>
          <input
            type="range" min={from} max={to} step={(to - from) / 500} value={section.at} onChange={(e) => moveCut(Number(e.target.value))}
            aria-label={`${name} plane position`} aria-valuetext={`${percent}% from ${ends[0].toLowerCase()} to ${ends[1].toLowerCase()}`}
            className="h-9 min-w-0 flex-1 cursor-pointer accent-primary"
          />
          <span className="w-9 text-right">{ends[1]}</span>
        </label>
        <div className="flex items-center justify-between gap-3 px-1">
          <p className="text-xs text-muted-foreground">A cut through surface models, not a scan. Hollow organs can look filled.</p>
          {partial && <Button size="xs" variant="secondary" onClick={showEverySystem}>Add all systems</Button>}
        </div>
      </div>
    </div>
  );
}
