import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, Clock3, ShieldCheck } from 'lucide-react';
import { Brand } from '../../components/Layout.jsx';
import { Failure, Success } from '../../components/Feedback.jsx';
import { useAuth } from '../../context/authContext.js';
import { auth, errorMessage } from '../../services/api.js';

function Field({ label, name, ...props }) {
  return <label className="field" htmlFor={name}>{label}<input id={name} name={name} required {...props} /></label>;
}

export default function AuthPage({ registration = false }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    if (new TextEncoder().encode(values.password).length > 72) {
      setError('Password must be at most 72 bytes.');
      return;
    }

    setError('');
    setBusy(true);
    try {
      if (registration) {
        await auth.register(values);
        navigate('/login', { replace: true, state: { registered: true } });
      } else {
        await login(values);
      }
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  }

  return <main className="auth-shell">
    <section className="auth-intro" aria-label="About AttendFlow">
      <Brand />
      <div className="auth-overview">
        <p className="auth-kicker">Employee attendance</p>
        <h1>Attendance, at a glance.</h1>
        <p>Record your workday, review your hours, and see how attendance affects monthly leave deductions.</p>
        <ul>
          <li><Clock3 size={19} /> Check in and out</li>
          <li><CalendarDays size={19} /> Review monthly attendance</li>
          <li><ShieldCheck size={19} /> Employee and HR access</li>
        </ul>
      </div>
      <span className="auth-footer">Business timezone · Asia/Kolkata</span>
    </section>
    <section className="auth-content">
      <div className="auth-form">
        <h2>{registration ? 'Create an employee account' : 'Sign in to AttendFlow'}</h2>
        <p className="muted">{registration ? 'Enter your employee details to get started.' : 'Use your work email to access your workspace.'}</p>
        {!registration && location.state?.registered && <Success message="Account created. You can sign in now." />}
        {error && <Failure message={error} />}
        <form onSubmit={submit}>
          {registration && <Field label="Full name" name="name" autoComplete="name" minLength={2} maxLength={100} />}
          <Field label="Work email" name="email" type="email" autoComplete="email" maxLength={254} />
          {registration && <div className="field-grid">
            <Field label="Department" name="department" maxLength={80} />
            <Field label="Designation" name="designation" autoComplete="organization-title" maxLength={80} />
          </div>}
          <Field label="Password" name="password" type="password" autoComplete={registration ? 'new-password' : 'current-password'}
            minLength={registration ? 8 : 1} maxLength={72} />
          {registration && <small className="muted">Use at least 8 characters.</small>}
          <button className="button button-primary auth-submit" disabled={busy}>
            {busy ? 'Please wait…' : registration ? 'Create account' : 'Sign in'}<ArrowRight size={18} />
          </button>
        </form>
        <p className="auth-switch">{registration ? 'Already registered?' : 'New employee?'}{' '}
          <Link to={registration ? '/login' : '/register'}>{registration ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </div>
    </section>
  </main>;
}
