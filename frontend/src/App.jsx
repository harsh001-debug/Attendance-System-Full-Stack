import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Failure, Loading } from './components/Feedback.jsx';
import { useAuth } from './context/authContext.js';
import AuthPage from './pages/auth/AuthPage.jsx';
import EmployeeHistory from './pages/employee/History.jsx';
import HrData from './pages/hr/HrData.jsx';
import Performance from './pages/Performance.jsx';
import WorkCalendar from './pages/WorkCalendar.jsx';

const EmployeeDashboard = lazy(() => import('./pages/employee/Dashboard.jsx'));
const HrDashboard = lazy(() => import('./pages/hr/Dashboard.jsx'));

export default function App() {
  const { user, loading, error, retry } = useAuth();
  if (loading) return <main className="center-screen">
    <div className="session-loader"><Loading label="Restoring session…" /></div>
  </main>;
  if (error) return <div className="center-screen"><Failure message={error} retry={retry} /></div>;

  const home = user?.role === 'HR' ? '/hr' : '/employee';
  if (!user) {
    return <Routes>
      <Route path="/login" element={<AuthPage key="login" />} />
      <Route path="/register" element={<AuthPage key="register" registration />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>;
  }

  return <Routes>
    <Route element={<Layout />}>
      {user.role === 'EMPLOYEE' && <>
        <Route path="/employee" element={<EmployeeDashboard />} />
        <Route path="/employee/history" element={<EmployeeHistory />} />
        <Route path="/employee/performance" element={<Performance />} />
        <Route path="/employee/work-calendar" element={<WorkCalendar />} />
      </>}
      {user.role === 'HR' && <>
        <Route path="/hr" element={<HrDashboard />} />
        <Route path="/hr/employees" element={<HrData key="employees" kind="employees" />} />
        <Route path="/hr/attendance" element={<HrData key="attendance" kind="attendance" />} />
        <Route path="/hr/reports" element={<HrData key="reports" kind="reports" />} />
        <Route path="/hr/performance" element={<Performance />} />
        <Route path="/hr/work-calendar" element={<WorkCalendar />} />
      </>}
    </Route>
    <Route path="*" element={<Navigate to={home} replace />} />
  </Routes>;
}
