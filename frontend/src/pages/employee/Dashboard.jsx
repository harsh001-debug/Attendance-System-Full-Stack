import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { useAuth } from '../../context/authContext.js';
import { useRequest } from '../../hooks/useRequest.js';
import { attendance } from '../../services/api.js';
import { duration, formatMonth } from '../../utils/format.js';
import { RequestState } from '../../components/Feedback.jsx';
import { ChartLoading, ClockLoading } from '../../components/LoadingStates.jsx';
import { AttendanceTable, Metric, PageHeading } from '../../components/Presentation.jsx';
import StatusChart from '../../components/StatusChart.jsx';
import TimeClock from './TimeClock.jsx';

async function loadMonthlyAttendance(month, signal) {
  const [{ summary }, { records }] = await Promise.all([
    attendance.summary({ month }, signal), attendance.history({ month }, signal),
  ]);
  return { summary, recent: records.slice(0, 5) };
}

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [revision, setRevision] = useState(0);
  const clock = useRequest(attendance.today, revision);
  const month = clock.data?.date.slice(0, 7);
  const request = useCallback((signal) => loadMonthlyAttendance(month, signal), [month]);
  const monthly = useRequest(month ? request : null, revision);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  return <>
    <PageHeading title={'Welcome, ' + user.name.split(' ')[0]}
      description={user.designation + ' · ' + user.department + ' · ' + user.employeeId}
      aside={month && <><CalendarDays size={17} />{formatMonth(month)}</>} />
    {monthly.data && <section className="panel" aria-label="Workdays this month">
      <div className="section-heading">
        <h2>Workdays this month</h2>
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <span>Days worked <strong>{monthly.data.summary.workedDays}</strong></span>
          <span>Scheduled workdays <strong>{monthly.data.summary.scheduledWorkdays}</strong></span>
        </div>
      </div>
    </section>}
    <div className="overview-grid">
      <div className="flex min-w-0 flex-col gap-3 [&>.panel]:grow">
        <RequestState state={clock} fallback={<ClockLoading />}>
          {(today) => <TimeClock data={today} refresh={refresh} />}
        </RequestState>
      </div>
      {month && <div className="flex min-w-0 flex-col gap-3 [&>.panel]:grow">
        <RequestState state={monthly} fallback={<ChartLoading />}>
          {({ summary }) => <StatusChart title="Monthly attendance" counts={summary.counts}
            statuses={['PRESENT', 'HALF_DAY', 'ABSENT', 'IN_PROGRESS']} />}
        </RequestState>
      </div>}
    </div>
    {monthly.data && <MonthlyDetails {...monthly.data} />}
  </>;
}

function MonthlyDetails({ summary, recent }) {
  return <>
    <div className="metrics-grid">
      <Metric label="Present days" value={summary.counts.PRESENT ?? 0} />
      <Metric label="Half days" value={summary.counts.HALF_DAY ?? 0} />
      <Metric label="Absent days" value={summary.counts.ABSENT ?? 0} />
      <Metric label="Worked hours" value={duration(summary.totalWorkingMinutes)} />
      <Metric label="Leave deduction" value={summary.leaveDeduction + ' d'} />
    </div>
    {summary.reviewCount > 0 && <p className="notice notice-warning" role="status">
      {summary.reviewCount === 1 ? '1 unfinished session needs review.' : summary.reviewCount + ' unfinished sessions need review.'}
    </p>}
    <section className="panel">
      <div className="section-heading"><h2>Recent attendance</h2>
        <Link to="/employee/history" className="text-link">View history</Link></div>
      <AttendanceTable rows={recent} pageSize={5} />
    </section>
  </>;
}
