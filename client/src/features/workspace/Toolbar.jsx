import { Fragment } from 'react';
import { Eclipse, SquareSplitHorizontal, EyeOff, Focus, Maximize, Move, RotateCcw, Rotate3d, Tags, ZoomIn } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAtlas } from '@/store/useAtlas';
import { toggleFullscreen } from './useShortcuts';

function Tool({ icon: Icon, label, hint, shortcut, className = '', ...props }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* aria-disabled keeps the button focusable, so its tooltip can explain why it is off */}
        <button
          type="button" aria-label={label} {...props}
          className={`${className} grid h-10 min-w-[2.35rem] shrink-0 place-items-center rounded-md px-1 sm:min-w-10 sm:px-2 text-muted-foreground transition-[color,background-color,scale] duration-150 hover:bg-accent hover:text-foreground active:scale-95 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent aria-pressed:bg-primary/15 aria-pressed:text-primary xl:min-w-14 xl:py-1`}
        >
          <Icon className="size-[18px]" aria-hidden="true" />
          <span className="hidden text-[11px] leading-tight xl:block">{label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>{hint}{shortcut && <kbd className="ml-2 font-sans font-semibold opacity-70">{shortcut}</kbd>}</TooltipContent>
    </Tooltip>
  );
}

export function Toolbar({ catalog, root }) {
  const { tool, selected, isolated, xray, labels, section } = useAtlas();
  const s = useAtlas.getState();
  const unit = catalog.get(selected);
  const can = !!unit?.available;
  const groups = [
    [
      { icon: Rotate3d, label: 'Rotate', hint: 'Drag to rotate', on: tool === 'rotate', run: () => s.setTool('rotate') },
      { icon: Move, label: 'Pan', hint: 'Drag to move the view', on: tool === 'pan', run: () => s.setTool('pan') },
      { icon: ZoomIn, label: 'Zoom', hint: 'Drag up or down to zoom', on: tool === 'zoom', run: () => s.setTool('zoom') },
      { icon: RotateCcw, label: 'Reset', hint: 'Reset the camera and the body', shortcut: 'R', run: s.reset },
    ],
    [
      { icon: Focus, label: 'Isolate', hint: can || isolated ? 'Show only the selected structure' : 'Select a structure to isolate it', shortcut: 'I', on: !!isolated, off: !can && !isolated, run: () => s.isolate(selected) },
      { icon: EyeOff, label: 'Hide', hint: can ? 'Hide the selected structure' : 'Select a structure to hide it', shortcut: 'H', off: !can, run: () => s.hide(catalog, selected) },
      { icon: Eclipse, label: 'X-ray', hint: 'Make everything but the selection transparent', shortcut: 'X', on: xray, run: s.toggleXray },
      { icon: SquareSplitHorizontal, label: 'Section', hint: 'Cut the body with a plane', shortcut: 'C', on: !!section, run: () => (section ? s.closeCut() : s.cut(catalog, 'coronal')) },
      { icon: Tags, label: 'Labels', hint: 'Label the structures in view', shortcut: 'L', on: labels, run: s.toggleLabels },
    ],
    document.fullscreenEnabled ? [{ icon: Maximize, className: 'max-sm:hidden', label: 'Full screen', hint: 'Toggle full screen', shortcut: 'F', run: () => toggleFullscreen(root) }] : [],
  ];
  return (
    <div className="absolute inset-x-2 bottom-3 flex justify-center">
      <div className="flex max-w-full items-center overflow-x-auto rounded-xl border bg-panel/90 p-1 shadow-xl shadow-black/30 backdrop-blur-sm [scrollbar-width:none]" role="toolbar" aria-label="Viewer tools">
        {groups.filter((g) => g.length).map((tools, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="max-sm:last-of-type:hidden mx-0.5 h-6 sm:mx-1 w-px shrink-0 bg-border" aria-hidden="true" />}
            {tools.map(({ on, off, run, ...t }) => (
              <Tool key={t.label} {...t} aria-pressed={on} aria-disabled={off || undefined} onClick={() => !off && run()} />
            ))}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
