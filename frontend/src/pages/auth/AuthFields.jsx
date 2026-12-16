import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export function Field({ label, name, ...props }) {
  return <label className="field auth-field" htmlFor={name}>
    {label}
    <input id={name} name={name} required {...props} />
  </label>;
}

export function PasswordField({ registration = false }) {
  const [visible, setVisible] = useState(false);
  return <div className="field auth-field">
    <label htmlFor="password">Password</label>
    <div className="password-field">
      <input id="password" name="password" required type={visible ? 'text' : 'password'}
        autoComplete={registration ? 'new-password' : 'current-password'}
        minLength={registration ? 8 : 1} maxLength={72} aria-describedby={registration ? 'password-hint' : undefined} />
      <button type="button" className="icon-button password-toggle" aria-label={visible ? 'Hide password' : 'Show password'}
        aria-controls="password" onClick={() => setVisible((shown) => !shown)}>
        {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
      </button>
    </div>
    {registration && <small id="password-hint" className="muted">Use at least 8 characters.</small>}
  </div>;
}
