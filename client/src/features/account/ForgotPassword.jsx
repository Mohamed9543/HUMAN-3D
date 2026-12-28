import { useState } from 'react';
import { Field, Form } from '@/components/Form';
import { api } from '@/lib/api';
import { FormPage, TextLink } from './AccountPage';

export default function ForgotPassword() {
  const [sent, setSent] = useState(null);
  const ask = async ({ email }) => setSent({ email, ...await api('/auth/forgot-password', { method: 'POST', body: { email } }) });
  if (sent) {
    return (
      <FormPage title={sent.delivery === 'log' ? 'Check the server’s log' : 'Check your email'}>
        <p role="status" className="text-muted-foreground">
          If <span className="text-foreground">{sent.email}</span> has an account, {sent.delivery === 'log'
            ? 'a link to choose a new password was written to the server’s log, because this server has no mail service yet.'
            : 'a link to choose a new password is on its way.'} It works once, for one hour.
        </p>
        <p className="mt-6"><TextLink to="/sign-in">Back to sign-in</TextLink></p>
      </FormPage>
    );
  }
  return (
    <FormPage title="Choose a new password" intro="Enter the email of your account to get a link.">
      <Form action={ask} submit="Send the link">
        <Field label="Email" name="email" type="email" autoComplete="username" inputMode="email" />
      </Form>
      <p className="mt-8"><TextLink to="/sign-in">Back to sign-in</TextLink></p>
    </FormPage>
  );
}
