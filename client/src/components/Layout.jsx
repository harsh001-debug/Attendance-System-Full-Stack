import { Suspense, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity, CalendarDays, CalendarRange, ClipboardList, LayoutDashboard, LogOut, Menu, Users, X,
} from 'lucide-react';
import { useAuth } from '../context/authContext.js';
import { errorMessage } from '../services/api.js';
import { initials } from '../utils/format.js';
import { Failure, ProgressIcon } from './Feedback.jsx';
import { OverviewLoading } from './LoadingStates.jsx';
import NotificationBell from './NotificationBell.jsx';

const employeeLinks = [
  { path: '/employee', title: 'Overview', icon: LayoutDashboard },
  { path: '/employee/history', title: 'Attendance history', icon: CalendarDays },
  { path: '/employee/work-calendar', title: 'Work calendar', icon: CalendarRange },
];
const hrLinks = [
  { path: '/hr', title: 'Overview', icon: LayoutDashboard },
  { path: '/hr/employees', title: 'Employee directory', icon: Users },
  { path: '/hr/attendance', title: 'Attendance records', icon: ClipboardList },
  { path: '/hr/reports', title: 'Monthly reports', icon: CalendarDays },
  { path: '/hr/work-calendar', title: 'Work calendar', icon: CalendarRange },
];

export function Brand() {
  return <div className="brand">
    <span className="brand-mark"><Activity size={20} strokeWidth={2.4} aria-hidden="true" /></span>
    <span>AttendFlow</span>
  </div>;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isHR = user.role === 'HR';
  const links = isHR ? hrLinks : employeeLinks;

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
        <div className="sidebar-actions">
          <NotificationBell calendarPath={(isHR ? '/hr' : '/employee') + '/work-calendar'} />
          <button className="menu-toggle icon-button" onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded} aria-controls="workspace-navigation" aria-label={expanded ? 'Close navigation' : 'Open navigation'}>
            {expanded ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>
      <div className={'sidebar-body' + (expanded ? ' expanded' : '')} id="workspace-navigation">
        <nav aria-label="Workspace">
          {links.map(({ path, title, icon: Icon }) =>
            <NavLink end key={path} to={path} onClick={() => setExpanded(false)}>
              <Icon size={17} aria-hidden="true" /><span>{title}</span>
            </NavLink>)}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-profile">
            <span className="avatar">{initials(user.name)}</span>
            <div><strong>{user.name}</strong><small>{isHR ? 'HR administrator' : 'Employee'}</small></div>
          </div>
          <button className="logout" onClick={signOut} disabled={busy} aria-busy={busy}>
            {busy ? <ProgressIcon /> : <LogOut size={18} aria-hidden="true" />}
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </aside>
    <div className="workspace">
      <main id="main-content" className="main-content" tabIndex={-1}>
        {error && <Failure message={error} />}
        <Suspense fallback={<OverviewLoading hr={isHR} heading />}><Outlet /></Suspense>
      </main>
    </div>
  </div>;
}
