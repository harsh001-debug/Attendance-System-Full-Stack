import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity, CalendarDays, ChevronRight, ClipboardList, Clock3, LayoutDashboard, LogOut, Menu, Users, X,
} from 'lucide-react';
import { useAuth } from '../context/authContext.js';
import { errorMessage } from '../services/api.js';
import { initials } from '../utils/format.js';
import { Failure } from './Feedback.jsx';

const employeeLinks = [
  { path: '/employee', title: 'Overview', icon: LayoutDashboard },
  { path: '/employee/history', title: 'Attendance history', icon: CalendarDays },
];
const hrLinks = [
  { path: '/hr', title: 'Overview', icon: LayoutDashboard },
  { path: '/hr/employees', title: 'Employee directory', icon: Users },
  { path: '/hr/attendance', title: 'Attendance records', icon: ClipboardList },
  { path: '/hr/reports', title: 'Monthly reports', icon: CalendarDays },
];

export function Brand() {
  return <div className="brand">
    <span className="brand-mark"><Activity size={23} strokeWidth={2.5} /></span>
    <span>AttendFlow</span>
  </div>;
}

export default function Layout() {
  const { user, timezone, logout } = useAuth();
  const { pathname } = useLocation();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isHR = user.role === 'HR';
  const links = isHR ? hrLinks : employeeLinks;
  const current = links.find((link) => link.path === pathname);

  async function signOut() {
    setBusy(true);
    setError('');
    try {
      await logout();
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  }

  return <div className="app-shell">
    <a href="#main-content" className="skip-link">Skip to content</a>
    <aside className="sidebar">
      <div className="sidebar-header">
        <Brand />
        <button className="menu-toggle icon-button" onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded} aria-controls="workspace-navigation" aria-label={expanded ? 'Close navigation' : 'Open navigation'}>
          {expanded ? <X size={23} /> : <Menu size={23} />}
        </button>
      </div>
      <div className={'sidebar-body' + (expanded ? ' expanded' : '')} id="workspace-navigation">
        <div className="sidebar-content">
          <p className="nav-caption">{isHR ? 'HR workspace' : 'Employee workspace'}</p>
          <nav aria-label="Workspace">
            {links.map(({ path, title, icon: Icon }) =>
              <NavLink end key={path} to={path} onClick={() => setExpanded(false)}>
                <Icon size={18} /><span>{title}</span><ChevronRight className="nav-arrow" size={15} />
              </NavLink>)}
          </nav>
        </div>
        <div className="sidebar-footer">
          <div className="sidebar-profile">
            <span className="avatar">{initials(user.name)}</span>
            <div><strong>{user.name}</strong><small>{isHR ? 'HR administrator' : user.employeeId}</small></div>
          </div>
          <button className="logout" onClick={signOut} disabled={busy}>
            <LogOut size={18} />{busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="breadcrumb"><span>{isHR ? 'Human Resources' : 'My workspace'}</span><ChevronRight size={15} />
          <strong>{current?.title}</strong></div>
        <div className="topbar-note"><Clock3 size={16} /><span>{timezone}</span></div>
      </header>
      <main id="main-content" className="main-content" tabIndex={-1}>
        {error && <Failure message={error} />}
        <Outlet />
      </main>
    </div>
  </div>;
}
