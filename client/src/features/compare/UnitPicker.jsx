import { useMemo, useState } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandList } from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { SUGGESTED, UnitItem } from '@/features/workspace/SearchBox';
import { partnersOf } from '@/lib/compare';

/** Button that names the chosen structure and opens a search to change it. `other` is the structure it is compared with. */
export function UnitPicker({ catalog, unit, other, label, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const searching = query.trim() !== '';
    const units = searching ? catalog.search(query) : other ? partnersOf(catalog, other) : SUGGESTED.map((k) => catalog.resolve(k));
    return units.filter((u) => u && u.id !== other?.id);
  }, [catalog, query, other]);
  const choose = (u) => { setOpen(false); onChange(u.id); };
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setQuery(''); }}>
      <DialogTrigger asChild>
        <button type="button" aria-label={unit ? `${label}: ${unit.name}. Change` : `Choose the ${label.toLowerCase()}`}
          className="flex h-full min-h-12 w-full items-center gap-2 rounded-lg border border-input bg-surface px-3 py-2 text-left transition-colors hover:border-primary/60 sm:px-4">
          <span className={`min-w-0 flex-1 break-words ${unit ? 'font-semibold [font-stretch:110%] sm:text-lg' : 'text-muted-foreground'}`}>{unit?.name ?? 'Choose a structure'}</span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </DialogTrigger>
      <DialogContent className="top-[10dvh] translate-y-0 gap-0 overflow-hidden p-0" showCloseButton={false}>
        <DialogTitle className="sr-only">{label}</DialogTitle>
        <DialogDescription className="sr-only">Search by anatomical or common name, then choose a result.</DialogDescription>
        <Command shouldFilter={false} label="Search structures">
          <CommandInput value={query} onValueChange={setQuery} placeholder="Search 1,600+ structures" className="h-12" />
          <CommandList className="max-h-[60dvh] p-1">
            <CommandEmpty className="px-3 py-6 text-left text-sm text-muted-foreground">Nothing matches “{query}”. Try a common name such as “kneecap”, or a shorter word.</CommandEmpty>
            <CommandGroup heading={query.trim() ? undefined : other ? `Related to ${other.name.toLowerCase()}` : 'Suggestions'}>
              {results.map((u) => <UnitItem key={u.id} unit={u} onSelect={choose} />)}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
