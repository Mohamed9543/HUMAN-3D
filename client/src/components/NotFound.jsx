import { Button } from '@/components/ui/button';

export function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="max-w-md space-y-4">
        <h1 className="text-2xl">This page does not exist</h1>
        <p className="text-muted-foreground">The address may be mistyped, or the page may have moved.</p>
        <div className="flex gap-2">
          <Button asChild><a href="/explore">Open the anatomy workspace</a></Button>
          <Button asChild variant="outline"><a href="/">Go to the home page</a></Button>
        </div>
      </div>
    </main>
  );
}
