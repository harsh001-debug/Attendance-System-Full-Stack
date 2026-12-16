import { useCallback, useId } from 'react';
import { Trophy } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { MonthFilter } from '../components/Filters.jsx';
import { RequestState } from '../components/Feedback.jsx';
import { TableLoading } from '../components/LoadingStates.jsx';
import { DataTable, PageHeading } from '../components/Presentation.jsx';
import { useAuth } from '../context/authContext.js';
import { useRequest } from '../hooks/useRequest.js';
import { performance } from '../services/api.js';
import { currentBusinessDate, duration, formatDate, formatMonth } from '../utils/format.js';

export default function Performance() {
  const { user, timezone } = useAuth();
  const periodLabel = useId();
  const [search, setSearch] = useSearchParams();
  const today = currentBusinessDate(timezone);
  const period = search.get('period') === 'month' ? 'month' : 'week';
  const date = search.get('date') ?? today;
  const load = useCallback((signal) => performance.rankings({ period, date }, signal), [period, date]);
  const state = useRequest(load);

  const columns = [
    ['Rank', (row) => <span className="inline-flex items-center gap-2">
      {row.rank === 1 && <Trophy size={16} className="text-[#885719]" aria-hidden="true" />}
      {row.rank}
    </span>],
    ['Employee', ({ employee }) => <>
      <strong>{employee.name}</strong>{employee._id === user._id && <span className="muted"> (You)</span>}
    </>],
    ['Worked hours', (row) => <strong>{duration(row.minutes)}</strong>],
  ];

  return <>
    <PageHeading title="Performance" description="Compare completed work hours across employees." />
    <section className="panel">
      <div className="filters">
        <label className="field">
          <span id={periodLabel}>Period</span>
          <select aria-labelledby={periodLabel} value={period} onChange={(event) => setSearch({ period: event.target.value })}>
            <option value="week">Week</option>
            <option value="month">Month</option>
          </select>
        </label>
        {period === 'month'
          ? <MonthFilter value={date.slice(0, 7)} max={today.slice(0, 7)}
              onChange={(month) => setSearch({ period, date: month + '-01' })} />
          : <label className="field">Date in week
              <input type="date" value={date} min="2000-01-01" max={today} onChange={(event) => {
                const value = event.target.value;
                if (value >= '2000-01-01' && value <= today) setSearch({ period, date: value });
              }} />
            </label>}
      </div>
      <RequestState state={state} fallback={<TableLoading label="Loading performance rankings…" />}>
        {({ start, end, through, rankings }) => <>
          <div className="section-heading">
            <div>
              <h2>{period === 'month' ? formatMonth(start.slice(0, 7)) : formatDate(start) + ' – ' + formatDate(end)}</h2>
              {through < end && <p>Hours recorded through {formatDate(through)}</p>}
            </div>
          </div>
          <DataTable key={period + date} rows={rankings} columns={columns} keyFor={(row) => row.employee._id}
            label="Employee work-hours rankings" empty="No completed work hours for this period." />
        </>}
      </RequestState>
    </section>
  </>;
}
