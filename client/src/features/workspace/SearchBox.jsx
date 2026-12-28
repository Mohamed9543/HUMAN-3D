import { useMemo, useState } from 'react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { SYSTEMS, systemById } from '@/data/systems';
import { useAtlas } from '@/store/useAtlas';

/** One search result: the name, its system and its everyday name. */
export function UnitItem({ unit: u, onSelect }) {
  return (
    <CommandItem value={u.id} onSelect={() => onSelect(u)} className="flex-col items-start gap-0 py-1.5">
      <span>{u.name}</span>
      <span className="text-xs text-muted-foreground">
        {systemById[u.system].short}{u.content?.common && u.content.common.toLowerCase() !== u.name.toLowerCase().replace(/^(left|right) /, '') ? `, ${u.content.common}` : ''}
        {!u.available && ' (no 3D model)'}
      </span>
    </CommandItem>
  );
}

export const SUGGESTED = ['heart', 'brain', 'femur', 'diaphragm', 'kidney', 'biceps-brachii'];

/** Structure search. Shows `children` while the query is empty, so the desktop sidebar can share the space. */
export function SearchBox({ catalog, inputRef, children }) {
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState('');
  const locate = useAtlas((s) => s.locate);
  const results = useMemo(() => catalog.search(query, { system: system || null }), [catalog, query, system]);
  const suggested = useMemo(() => SUGGESTED.map((k) => catalog.resolve(k)).filter(Boolean), [catalog]);
  const searching = query.trim() !== '';
  const open = (u) => { locate(catalog, u.id); };

  const row = (u) => <UnitItem key={u.id} unit={u} onSelect={open} />;

  return (
    <Command shouldFilter={false} className="min-h-0 flex-1 rounded-none bg-transparent" label="Search structures">
      <div className="mx-3 mt-1 mb-2 rounded-lg border border-input bg-background max-lg:mt-3 focus-within:border-ring [&_[data-slot=command-input-wrapper]]:border-0">
        <CommandInput ref={inputRef} value={query} onValueChange={setQuery} placeholder="Search 1,600+ structures" className="placeholder:text-muted-foreground"
          onKeyDown={(e) => { if (e.key === 'Escape') { setQuery(''); e.currentTarget.blur(); } }} />
      </div>
      {searching || !children ? (
        <>
          <label className="mx-3 mb-1 flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
            Filter by system
            <select value={system} onChange={(e) => setSystem(e.target.value)} className="rounded-md border border-input bg-background px-2 py-1 text-foreground">
              <option value="">All systems</option>
              {SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.short}</option>)}
            </select>
          </label>
          <CommandList className="max-h-none flex-1 px-1 pb-4">
            {searching ? (
              <>
                <CommandEmpty className="px-4 py-6 text-left text-sm text-muted-foreground">
                  Nothing matches “{query}”{system ? ` in the ${systemById[system].short.toLowerCase()} system` : ''}. Try a common name such as “kneecap”, or a shorter word.
                </CommandEmpty>
                {results.map(row)}
              </>
            ) : <CommandGroup heading="Suggestions">{suggested.map(row)}</CommandGroup>}
          </CommandList>
        </>
      ) : (
        <>
          {/* The field always names its list of results, so the list has to exist. */}
          <CommandList className="hidden" />
          {children}
        </>
      )}
    </Command>
  );
}
