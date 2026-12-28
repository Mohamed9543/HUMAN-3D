import { useLocation } from 'react-router';
import { Field, Form } from '@/components/Form';
import { useAccount } from '@/store/useAccount';
import { CarryOver, EntryPage, TextLink } from './AccountPage';

export default function SignIn() {
  const { state } = useLocation();
  return (
    <EntryPage title="Sign in" intro={state?.notice}>
      <Form action={useAccount.getState().signIn} submit="Sign in">
        <Field label="Email" name="email" type="email" autoComplete="username" inputMode="email" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
        <CarryOver />
      </Form>
      <p className="mt-8 border-t pt-5 text-muted-foreground">New here? <TextLink to="/create-account" state={{ from: state?.from }}>Create an account</TextLink></p>
      <p className="mt-2 text-muted-foreground"><TextLink to="/forgot-password">I forgot my password</TextLink></p>
    </EntryPage>
  );
}
