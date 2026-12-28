import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Form, NewPasswordField } from '@/components/Form';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAccount } from '@/store/useAccount';
import { FormPage, TextLink } from './AccountPage';

export default function ResetPassword() {
  const [token] = useState(() => window.location.hash.slice(1));
  const navigate = useNavigate();
  // The link is as good as a password for an hour, so it does not stay in the address bar or the history.
  useEffect(() => { if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname); }, []);

  const reset = async ({ password }) => {
    await api('/auth/reset-password', { method: 'POST', body: { token, password } });
    // Every session has ended, including one in this browser.
    await useAccount.getState().refresh();
    navigate('/sign-in', { replace: true, state: { notice: 'Your password has been changed. Sign in with the new one.' } });
  };
  if (!token) {
    return (
      <FormPage title="This link is not complete" intro="Open the link from the email again, or ask for a new one.">
        <Button asChild size="lg"><TextLink to="/forgot-password" className="">Ask for a new link</TextLink></Button>
      </FormPage>
    );
  }
  return (
    <FormPage title="Choose a new password" intro="This signs you out on every device.">
      <Form action={reset} submit="Save the new password">
        {(error) => (
          <>
            <NewPasswordField label="New password" />
            {error?.code === 'reset_link_invalid' && <p><TextLink to="/forgot-password">Ask for a new link</TextLink></p>}
          </>
        )}
      </Form>
    </FormPage>
  );
}
