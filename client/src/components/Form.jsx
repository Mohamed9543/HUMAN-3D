import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

const Errors = createContext({});

/**
 * A form that sends its values to `action` and shows what the server says: next to the field it is about, or above the button.
 * `children` can be a function that receives the error, for forms that react to one.
 */
export function Form({ action, submit, busy = 'One moment…', variant, children, className = '' }) {
  const [state, setState] = useState({ busy: false, error: null });
  const ref = useRef(null);
  const { error } = state;
  // Moves to the first problem, so it is read out and can be corrected at once.
  useEffect(() => { if (error) ref.current?.querySelector('[aria-invalid=true], [role=alert]')?.focus(); }, [error]);

  const send = async (e) => {
    e.preventDefault();
    if (state.busy) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setState({ busy: true, error: null });
    try {
      await action(values);
      setState({ busy: false, error: null });
    } catch (err) {
      setState({ busy: false, error: err });
    }
  };
  const fields = error?.fields ?? {};
  return (
    <Errors value={fields}>
      <form ref={ref} onSubmit={send} noValidate className={`grid gap-5 ${className}`}>
        {typeof children === 'function' ? children(error) : children}
        {error && Object.keys(fields).length === 0 && <p role="alert" tabIndex={-1} className="rounded-md border border-destructive/50 bg-destructive/10 px-3.5 py-2.5 text-sm outline-none">{error.message}</p>}
        <Button type="submit" size="lg" variant={variant} className="h-11 justify-self-start" aria-disabled={state.busy}>{state.busy ? busy : submit}</Button>
      </form>
    </Errors>
  );
}

export function Field({ label, name, hint, type = 'text', ...props }) {
  const id = useId();
  const error = useContext(Errors)[name];
  const [shown, setShown] = useState(false);
  const password = type === 'password';
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input
          id={id} name={name} type={password && shown ? 'text' : type} required aria-invalid={!!error} aria-describedby={error || hint ? `${id}-note` : undefined}
          className={`h-11 w-full rounded-md border border-input bg-surface px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive ${password ? 'pr-11' : ''}`} {...props}
        />
        {password && (
          <button type="button" onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={`Show ${label.toLowerCase()}`} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground">
            {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {(error || hint) && <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? 'text-destructive' : 'text-muted-foreground'}`}>{error ?? hint}</p>}
    </div>
  );
}

export const NewPasswordField = ({ label = 'Password', name = 'password' }) => <Field label={label} name={name} type="password" autoComplete="new-password" hint="At least 10 characters. A few words in a row work well." />;
