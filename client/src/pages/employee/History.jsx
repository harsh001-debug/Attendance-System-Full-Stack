import { useCallback, useState } from 'react';
import { attendance } from '../../services/api.js';
import { useRequest } from '../../hooks/useRequest.js';
import { currentMonth } from '../../utils/format.js';
import { Failure, ProgressIcon, RequestState } from '../../components/Feedback.jsx';
import { TableLoading } from '../../components/LoadingStates.jsx';
import { MonthFilter, StatusFilter } from '../../components/Filters.jsx';
import { AttendanceTable, PageHeading } from '../../components/Presentation.jsx';
import { useAuth } from '../../context/authContext.js';

export default function EmployeeHistory() {
  const { timezone } = useAuth();
  const [month, setMonth] = useState(() => currentMonth(timezone));
  const [status, setStatus] = useState('');
  const request = useCallback((signal) => attendance.history({ month, status: status || undefined }, signal), [month, status]);
  const state = useRequest(request);
  const loadSummary = useCallback((signal) => attendance.summary({ month }, signal), [month]);
  const monthly = useRequest(loadSummary);

  return <>
    <PageHeading title="Attendance history" />
    <section className="panel">
      <div className="filters">
        <MonthFilter value={month} onChange={setMonth} /><StatusFilter value={status} onChange={setStatus} />
        <p className="filter-note">Times in {timezone}</p>
      </div>
      <div className="section-heading">
        {monthly.loading && <span className="muted inline-flex items-center gap-2" role="status">
          <ProgressIcon size={15} /> Loading monthly deduction…
        </span>}
        {monthly.data && <p>Monthly leave deduction <strong className="deduction">{monthly.data.summary.leaveDeduction} d</strong></p>}
      </div>
      {monthly.error && <div className="panel-feedback"><Failure message={monthly.error} retry={monthly.retry} /></div>}
      <RequestState state={state} fallback={<TableLoading label="Loading attendance history…" />}>
        {({ records }) => <AttendanceTable rows={records} />}
      </RequestState>
    </section>
  </>;
}
