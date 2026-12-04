import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, CircleCheck, CircleHelp, CircleX, Clock3, Timer, Users } from 'lucide-react';
import { RequestState } from '../../components/Feedback.jsx';
import { Metric, PageHeading } from '../../components/Presentation.jsx';
import StatusChart from '../../components/StatusChart.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import { hr } from '../../services/api.js';
import { formatDate } from '../../utils/format.js';

export default function HrDashboard() {
  const state = useRequest(hr.dashboard);
  return <>
    <PageHeading title="HR overview" description="Track today’s attendance and review employee records."
      aside={state.data && <><CalendarDays size={17} />{formatDate(state.data.date)}</>} />
    <RequestState state={state}>{(data) => <>
      <div className="metrics-grid hr-metrics">
        <Metric label="Total employees" value={data.totalEmployees} icon={Users} tone="blue" />
        <Metric label="Present today" value={data.counts.PRESENT ?? 0} icon={CircleCheck} />
        <Metric label="Finalized absences" value={data.counts.ABSENT ?? 0} icon={CircleX} tone="red" />
        <Metric label="Not marked" value={data.counts.NOT_MARKED ?? 0} icon={CircleHelp} tone="blue" />
        <Metric label="Currently working" value={data.currentlyWorking} icon={Timer} />
        <Metric label="Late arrivals" value={data.lateArrivals} icon={Clock3} tone="amber" />
      </div>
      <div className="hr-overview">
        <StatusChart title="Today’s attendance" counts={data.counts}
          statuses={['PRESENT', 'HALF_DAY', 'ABSENT', 'IN_PROGRESS', 'NOT_MARKED', 'WEEK_OFF']} />
        <section className="panel hr-links">
          <h2>Attendance management</h2>
          <p className="muted">Find employees and review their attendance and deductions.</p>
          {data.needsReview > 0 && <p className="notice notice-warning">
            {data.needsReview} unfinished session(s) from previous days need review.
          </p>}
          <Link to="/hr/employees">Employee directory <ArrowRight size={17} /></Link>
          <Link to="/hr/attendance">Attendance records <ArrowRight size={17} /></Link>
          <Link to="/hr/reports">Monthly leave deductions <ArrowRight size={17} /></Link>
        </section>
      </div>
    </>}</RequestState>
  </>;
}
