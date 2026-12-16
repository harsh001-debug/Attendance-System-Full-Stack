import { useEffect, useState } from 'react';
import { ArrowLeft, MailCheck } from 'lucide-react';
import { Failure, ProgressIcon } from '../../components/Feedback.jsx';
import { auth, errorMessage } from '../../services/api.js';
import { Field, PasswordField } from './AuthFields.jsx';

export default function SignupForm({ role, busy, setBusy, onComplete }) {
  const [challenge, setChallenge] = useState(null);
  const [emailDraft, setEmailDraft] = useState('');
  const [error, setError] = useState('');
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!challenge) return;
    const timer = window.setInterval(() => setNow(performance.now()), 1000);
    return () => window.clearInterval(timer);
  }, [challenge]);

  const resendIn = challenge ? Math.max(0, Math.ceil((challenge.resendDeadline - now) / 1000)) : 0;

  async function send(email, action) {
    if (busy) return;
    setBusy(action);
    setError('');
    try {
      const next = await auth.requestSignupCode({ email, role });
      const receivedAt = performance.now();
      setEmailDraft(email);
      setChallenge({ email, challengeId: next.challengeId, resendDeadline: receivedAt + next.resendAfterMs });
      setNow(receivedAt);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy('');
    }
  }

  function sendFirst(event) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get('email').trim().toLowerCase();
    send(email, 'send');
  }

  async function complete(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (new TextEncoder().encode(values.password).length > 72) {
      setError('Password must be at most 72 bytes.');
      return;
    }

    setBusy('register');
    setError('');
    try {
      const { user } = await auth.register({ ...values, role, email: challenge.email, challengeId: challenge.challengeId });
      onComplete(user);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy('');
    }
  }

  if (!challenge) return <>
    {error && <Failure message={error} />}
    <form onSubmit={sendFirst}>
      <Field name="email" label="Work email" type="email" autoComplete="email"
        maxLength={254} defaultValue={emailDraft} readOnly={Boolean(busy)} />
      <button className="button button-primary auth-submit" disabled={Boolean(busy)} aria-busy={Boolean(busy)}>
        {busy && <ProgressIcon />}{busy ? 'Sending code…' : 'Send verification code'}
      </button>
    </form>
  </>;

  return <>
    <div className="auth-verification">
      <MailCheck size={21} aria-hidden="true" />
      <div><p aria-live="polite">If this email can be verified for the selected workspace, a code will arrive at <strong>{challenge.email}</strong>.</p>
        <button className="text-link" type="button" disabled={Boolean(busy)} onClick={() => {
          setChallenge(null);
          setError('');
        }}><ArrowLeft size={14} /> Change email</button></div>
    </div>
    {error && <Failure message={error} />}
    <form onSubmit={complete}>
      <Field name="code" label="Email verification code" inputMode="numeric" autoComplete="one-time-code"
        pattern="[0-9]{6}" maxLength={6} placeholder="6-digit code" key={challenge.challengeId} autoFocus />
      <button className="text-link resend-link" type="button" disabled={Boolean(busy) || resendIn > 0}
        aria-busy={busy === 'resend'} onClick={() => send(challenge.email, 'resend')}>
        {busy === 'resend' && <ProgressIcon size={15} />}
        {busy === 'resend' ? 'Sending…' : resendIn ? 'Resend code in ' + resendIn + 's' : 'Resend code'}
      </button>
      <Field label="Full name" name="name" autoComplete="name" minLength={2} maxLength={100} />
      <div className="field-grid">
        <Field label="Department" name="department" maxLength={80} />
        <Field label="Designation" name="designation" autoComplete="organization-title" maxLength={80} />
      </div>
      <PasswordField registration />
      <button className="button button-primary auth-submit" disabled={Boolean(busy)} aria-busy={busy === 'register'}>
        {busy === 'register' && <ProgressIcon />}{busy === 'register' ? 'Creating account…' : 'Verify and create account'}
      </button>
    </form>
  </>;
}
