import { Link } from 'react-router-dom';
import { CalendarDays } from 'lucide-react';
import { RequestState } from '../../components/Feedback.jsx';
import { OverviewLoading } from '../../components/LoadingStates.jsx';
import { Metric, PageHeading } from '../../components/Presentation.jsx';
import StatusChart from '../../components/StatusChart.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import { hr } from '../../services/api.js';
import { formatDate } from '../../utils/format.js';

export default function HrDashboard() {
  const state = useRequest(hr.dashboard);
  return <>
    <PageHeading title="HR overview"
      description={state.data && [(state.data.workingDay ? 'Working day' : 'Day off'), state.data.scheduleReason].filter(Boolean).join(' · ')}
      aside={state.data && <><CalendarDays size={17} />{formatDate(state.data.date)}</>} />
    <RequestState state={state} fallback={<OverviewLoading hr />}>{(data) => <>
      <div className="metrics-grid hr-metrics">
        <Metric label="Employees" value={data.totalEmployees} />
        <Metric label="Present today" value={data.counts.PRESENT ?? 0} />
        <Metric label="Finalized absences" value={data.counts.ABSENT ?? 0} />
        <Metric label="Not marked" value={data.counts.NOT_MARKED ?? 0} />
        <Metric label="Working now" value={data.currentlyWorking} />
        <Metric label="Late arrivals" value={data.lateArrivals} />
      </div>
      {data.needsReview > 0 && <p className="notice notice-warning">
        {data.needsReview === 1 ? '1 unfinished session needs review.' : data.needsReview + ' unfinished sessions need review.'}
        <Link className="text-link" to="/hr/attendance">View attendance records</Link>
      </p>}
      <StatusChart title="Today’s attendance" counts={data.counts}
        statuses={['PRESENT', 'HALF_DAY', 'ABSENT', 'IN_PROGRESS', 'NOT_MARKED', 'WEEK_OFF']} />
    </>}</RequestState>
  </>;
}
