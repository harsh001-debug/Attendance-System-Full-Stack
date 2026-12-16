import { CalendarDays, Clock3 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Success } from '../../components/Feedback.jsx';
import LoginForm from './LoginForm.jsx';
import SignupForm from './SignupForm.jsx';

const workspaces = [
  { role: 'EMPLOYEE', label: 'Employee' },
  { role: 'HR', label: 'HR' },
];

const sampleWeek = [
  { day: 'Mon', status: 'Present', duration: '8h' },
  { day: 'Tue', status: 'Present', duration: '8h' },
  { day: 'Wed', status: 'In progress', duration: '4h 30m' },
  { day: 'Thu', status: 'Scheduled' },
  { day: 'Fri', status: 'Scheduled' },
];

function workspaceUrl(path, role) {
  return role === 'HR' ? path + '?role=hr' : path;
}

function WorkweekPreview() {
  return <aside className="auth-overview" aria-labelledby="auth-overview-heading">
    <div className="auth-overview-content">
      <h2 id="auth-overview-heading">Attendance at a glance</h2>
      <figure className="auth-week">
        <figcaption>
          <span className="auth-week-icon"><CalendarDays size={18} aria-hidden="true" /></span>
          Sample work week
        </figcaption>
        <ul className="auth-week-days" role="list">
          {sampleWeek.map(({ day, duration, status }) => <li key={day} data-status={status}>
            <span className="auth-day-label">{day}</span>
            <span className="auth-day-track" aria-hidden="true"><span /></span>
            <span className="auth-day-summary">
              {duration && <strong>{duration}</strong>}
              <small>{status}</small>
            </span>
          </li>)}
        </ul>
        <div className="auth-week-total">
          <Clock3 size={16} aria-hidden="true" /> Hours recorded <strong>20h 30m</strong>
        </div>
      </figure>
    </div>
  </aside>;
}

function WorkspacePicker({ role, onChange, disabled }) {
  return <fieldset className="workspace-picker" disabled={disabled}>
    <legend>Workspace</legend>
    <div className="workspace-options">
      {workspaces.map(({ role: value, label }) =>
        <label className="workspace-option" key={value}>
          <input className="sr-only" type="radio" name="workspace" value={value} checked={role === value}
            onChange={() => onChange(value)} />
          <span className="workspace-choice">{label}</span>
        </label>,
      )}
    </div>
  </fieldset>;
}

export default function AuthPage({ registration = false }) {
  const [search, setSearch] = useSearchParams();
  const [busy, setBusy] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const role = search.get('role') === 'hr' ? 'HR' : 'EMPLOYEE';

  return <main className="auth-shell">
    <div className="auth-layout">
      <section className="auth-form" aria-labelledby="auth-heading">
        <header className="auth-intro">
          <h1 id="auth-heading">{registration ? 'Create an account' : 'Sign in'}</h1>
          <p>{registration
            ? 'Verify your work email to set up your account.'
            : 'Access attendance records and your work calendar.'}</p>
        </header>
        <WorkspacePicker role={role} disabled={Boolean(busy)} onChange={(next) => setSearch(next === 'HR' ? { role: 'hr' } : {}, { replace: true })} />
        {registration && role === 'HR' && <p className="auth-role-note">HR signup requires a preapproved work email.</p>}
        {!registration && location.state?.employeeId &&
          <Success message={'Account created. Your employee ID is ' + location.state.employeeId + '.'} />}
        {registration
          ? <SignupForm key={role} role={role} busy={busy} setBusy={setBusy} onComplete={({ email, employeeId }) =>
            navigate(workspaceUrl('/login', role), { replace: true, state: { email, employeeId } })} />
          : <LoginForm key={role} role={role} email={location.state?.email} busy={busy === 'login'}
            onBusyChange={(pending) => setBusy(pending ? 'login' : '')} />}
        <p className="auth-switch">{registration ? 'Already registered?' : 'New here?'}{' '}
          <Link to={workspaceUrl(registration ? '/login' : '/register', role)}
            aria-disabled={Boolean(busy)} tabIndex={busy ? -1 : undefined}
            onClick={(event) => { if (busy) event.preventDefault(); }}>
            {registration ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
      <WorkweekPreview />
    </div>
  </main>;
}
