import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Brand } from '../../components/Layout.jsx';
import { Success } from '../../components/Feedback.jsx';
import LoginForm from './LoginForm.jsx';
import SignupForm from './SignupForm.jsx';

const workspaces = [
  { role: 'EMPLOYEE', label: 'Employee' },
  { role: 'HR', label: 'HR' },
];

function workspaceUrl(path, role) {
  return role === 'HR' ? path + '?role=hr' : path;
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

  return <div className="auth-shell">
    <header className="auth-header"><Brand /></header>
    <main className="auth-content">
      <section className="auth-form" aria-labelledby="auth-heading">
        <h1 id="auth-heading">{registration ? 'Create an account' : 'Sign in'}</h1>
        <WorkspacePicker role={role} disabled={Boolean(busy)} onChange={(next) => setSearch(next === 'HR' ? { role: 'hr' } : {}, { replace: true })} />
        {registration && role === 'HR' && <p className="auth-role-note">HR signup requires a preapproved work email.</p>}
        {!registration && location.state?.employeeId &&
          <Success message={'Account created. Your employee ID is ' + location.state.employeeId + '.'} />}
        {registration
          ? <SignupForm key={role} role={role} busy={busy} setBusy={setBusy} onComplete={({ email, employeeId }) =>
            navigate(workspaceUrl('/login', role), { replace: true, state: { email, employeeId } })} />
          : <LoginForm key={role} role={role} email={location.state?.email} busy={busy === 'login'}
            onBusyChange={(pending) => setBusy(pending ? 'login' : '')} />}
        <p className="auth-switch">{registration ? 'Already registered?' : 'New to AttendFlow?'}{' '}
          <Link to={workspaceUrl(registration ? '/login' : '/register', role)}
            aria-disabled={Boolean(busy)} tabIndex={busy ? -1 : undefined}
            onClick={(event) => { if (busy) event.preventDefault(); }}>
            {registration ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </main>
  </div>;
}
