import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, CalendarMinus2, CircleCheck, CircleMinus, CircleX, Timer } from 'lucide-react';
import { useAuth } from '../../context/authContext.js';
import { useRequest } from '../../hooks/useRequest.js';
import { attendance } from '../../services/api.js';
import { duration, formatMonth } from '../../utils/format.js';
import { RequestState } from '../../components/Feedback.jsx';
import { AttendanceTable, Metric, PageHeading } from '../../components/Presentation.jsx';
import StatusChart from '../../components/StatusChart.jsx';
import TimeClock from './TimeClock.jsx';

async function loadOverview(signal) {
  const today = await attendance.today(signal);
  const month = today.date.slice(0, 7);
  const [{ summary }, { records }] = await Promise.all([
    attendance.summary({ month }, signal), attendance.history({ month }, signal),
  ]);
  return { today, month, summary, recent: records.slice(0, 5) };
}

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [revision, setRevision] = useState(0);
  const request = useCallback((signal) => loadOverview(signal), []);
  const overview = useRequest(request, revision);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return <>
    <PageHeading title={'Welcome, ' + user.name.split(' ')[0]}
      description={user.designation + ' · ' + user.department + ' · ' + user.employeeId}
      aside={overview.data && <><CalendarDays size={17} />{formatMonth(overview.data.month)}</>} />
    <RequestState state={overview}>{({ today, summary, recent }) => <>
      <div className="overview-grid">
        <TimeClock data={today} refresh={refresh} />
        <StatusChart title="Monthly attendance" counts={summary.counts} statuses={['PRESENT', 'HALF_DAY', 'ABSENT', 'IN_PROGRESS']} />
      </div>
      <div className="metrics-grid">
        <Metric label="Present days" value={summary.counts.PRESENT ?? 0} icon={CircleCheck} />
        <Metric label="Half days" value={summary.counts.HALF_DAY ?? 0} icon={CircleMinus} tone="amber" />
        <Metric label="Absent days" value={summary.counts.ABSENT ?? 0} icon={CircleX} tone="red" />
        <Metric label="Worked hours" value={duration(summary.totalWorkingMinutes)} icon={Timer} tone="blue" />
        <Metric label="Leave deduction" value={summary.leaveDeduction + ' d'} icon={CalendarMinus2} tone="blue" />
      </div>
      {summary.reviewCount > 0 && <p className="notice notice-warning" role="status">
        {summary.reviewCount} unfinished session(s) from previous days need review.
      </p>}
      <section className="panel">
        <div className="section-heading"><div><h2>Recent attendance</h2><p>Latest dates in this month</p></div>
          <Link to="/employee/history" className="text-link">View history <ArrowRight size={17} /></Link></div>
        <AttendanceTable rows={recent} pageSize={5} />
      </section>
    </>}</RequestState>
  </>;
}
