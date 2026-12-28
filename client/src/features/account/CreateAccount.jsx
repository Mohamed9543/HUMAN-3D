import { useLocation } from 'react-router';
import { Field, Form, NewPasswordField } from '@/components/Form';
import { useAccount } from '@/store/useAccount';
import { CarryOver, EntryPage, TextLink } from './AccountPage';

export default function CreateAccount() {
  const { state } = useLocation();
  return (
    <EntryPage title="Create an account" intro="It keeps your progress, scores and bookmarks the same on every device. Everything else works without one.">
      <Form action={useAccount.getState().register} submit="Create account">
        <Field label="Name" name="name" autoComplete="name" maxLength={80} />
        <Field label="Email" name="email" type="email" autoComplete="username" inputMode="email" />
        <NewPasswordField />
        <CarryOver />
        <p className="text-sm text-muted-foreground">We keep your name, email address and progress until you delete the account. More in the <TextLink to="/privacy">privacy notice</TextLink>.</p>
      </Form>
      <p className="mt-8 border-t pt-5 text-muted-foreground">Already have one? <TextLink to="/sign-in" state={{ from: state?.from }}>Sign in</TextLink></p>
    </EntryPage>
  );
}
