import { useCallback, useState } from 'react';
import { attendance } from '../../services/api.js';
import { useRequest } from '../../hooks/useRequest.js';
import { currentMonth, formatMonth } from '../../utils/format.js';
import { RequestState } from '../../components/Feedback.jsx';
import { MonthFilter, StatusFilter } from '../../components/Filters.jsx';
import { AttendanceTable, PageHeading } from '../../components/Presentation.jsx';
import { useAuth } from '../../context/authContext.js';

export default function EmployeeHistory() {
  const { timezone } = useAuth();
  const [month, setMonth] = useState(() => currentMonth(timezone));
  const [status, setStatus] = useState('');
  const request = useCallback((signal) => attendance.history({ month, status: status || undefined }, signal), [month, status]);
  const state = useRequest(request);

  return <>
    <PageHeading title="Attendance history" description="Review your check-in times, work hours, and daily deductions." />
    <section className="panel">
      <div className="filters"><MonthFilter value={month} onChange={setMonth} /><StatusFilter value={status} onChange={setStatus} /></div>
      <div className="section-heading"><h2>{formatMonth(month)}</h2></div>
      <RequestState state={state}>{({ records }) => <AttendanceTable rows={records} />}</RequestState>
    </section>
  </>;
}
