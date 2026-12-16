import { useState } from 'react';
import { Failure, ProgressIcon } from '../../components/Feedback.jsx';
import { useAuth } from '../../context/authContext.js';
import { errorMessage } from '../../services/api.js';
import { Field, PasswordField } from './AuthFields.jsx';

export default function LoginForm({ role, email = '', busy, onBusyChange }) {
  const [failure, setFailure] = useState(null);
  const { login } = useAuth();

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setFailure(null);
    onBusyChange(true);
    try {
      await login({ ...values, role });
    } catch (error) {
      setFailure({ role, message: errorMessage(error) });
    } finally {
      onBusyChange(false);
    }
  }

  return <>
    {failure?.role === role && <Failure message={failure.message} />}
    <form onSubmit={submit}>
      <Field label="Work email or employee ID" name="identifier" autoComplete="username"
        autoCapitalize="none" spellCheck={false} maxLength={254} defaultValue={email} />
      <PasswordField />
      <button className="button button-primary auth-submit" disabled={busy} aria-busy={busy}>
        {busy && <ProgressIcon />}{busy ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  </>;
}
