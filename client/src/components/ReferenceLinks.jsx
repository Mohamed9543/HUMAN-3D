import { ExternalLink } from 'lucide-react';

export function ReferenceLinks({ items }) {
  return (
    <ul className="space-y-1.5">
      {items.map((r) => (
        <li key={r.url}><a href={r.url} target="_blank" rel="noreferrer" className="inline text-sm text-primary underline decoration-primary/40 underline-offset-3 hover:decoration-primary">{r.title}<ExternalLink className="ml-1 inline size-3" aria-label="(opens in a new tab)" /></a></li>
      ))}
    </ul>
  );
}
