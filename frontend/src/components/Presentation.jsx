import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Empty } from './Feedback.jsx';
import { duration, formatDate, formatTime, statusLabels } from '../utils/format.js';
import { useAuth } from '../context/authContext.js';

export function PageHeading({ title, description, aside }) {
  return <div className="page-heading">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {aside && <div className="heading-aside">{aside}</div>}
  </div>;
}

export function Metric({ label, value }) {
  return <div className="metric panel">
    <p>{label}</p><strong>{value}</strong>
  </div>;
}

export function StatusBadge({ status }) {
  return <span className={'status status-' + status.toLowerCase()}>{statusLabels[status]}</span>;
}

export function DataTable({ rows, columns, keyFor, label, empty, pageSize = 10 }) {
  const [page, setPage] = useState(0);
  const lastPage = Math.max(0, Math.ceil(rows.length / pageSize) - 1);
  const current = Math.min(page, lastPage);
  if (!rows.length) return <Empty message={empty} />;
  const start = current * pageSize;

  return <>
    <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table>
        <caption className="sr-only">{label}</caption>
        <thead><tr>{columns.map(([name]) => <th scope="col" key={name}>{name}</th>)}</tr></thead>
        <tbody>{rows.slice(start, start + pageSize).map((row) => <tr key={keyFor(row)}>
          {columns.map(([name, render]) => <td key={name}>{render(row)}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    {lastPage > 0 && <div className="pagination">
      <span aria-live="polite">{start + 1}–{Math.min(start + pageSize, rows.length)} of {rows.length}</span>
      <div>
        <button className="icon-button button-secondary" aria-label="Previous page" disabled={!current}
          onClick={() => setPage(current - 1)}><ChevronLeft size={18} /></button>
        <button className="icon-button button-secondary" aria-label="Next page" disabled={current === lastPage}
          onClick={() => setPage(current + 1)}><ChevronRight size={18} /></button>
      </div>
    </div>}
  </>;
}

export function EmployeeCell({ employee }) {
  return <div className="table-employee"><strong>{employee.name}</strong><small>{employee.employeeId}</small></div>;
}

export function AttendanceTable({ rows, showEmployee = false, pageSize, onEditDeduction }) {
  const { timezone } = useAuth();
  const columns = [
    ['Date', (row) => formatDate(row.date)],
    ['Check-in', (row) => <>{formatTime(row.checkIn, timezone)}{row.isLate && <small className="late-tag">Late</small>}</>],
    ['Check-out', (row) => formatTime(row.checkOut, timezone)],
    ['Worked', (row) => row.checkOut ? duration(row.workingMinutes) : '—'],
    ['Status', (row) => <><StatusBadge status={row.status} />
      {row.needsReview && <small className="late-tag">Review</small>}</>],
    ['Leave deduction', (row) => <div className="deduction-cell">
      <span>{row.leaveDeduction === null ? '—' : row.leaveDeduction + ' d'}
        {row.manualLeaveType && <small>Set by HR</small>}</span>
      {onEditDeduction && <button className="text-link" type="button"
        aria-label={'Edit leave deduction for ' + row.employee.name + ' on ' + formatDate(row.date)}
        onClick={() => onEditDeduction(row)}>{row.manualLeaveType ? 'Edit' : 'Set'}</button>}
    </div>],
  ];
  if (showEmployee) columns.unshift(['Employee', (row) => <EmployeeCell employee={row.employee} />]);

  return <DataTable rows={rows} columns={columns} label="Attendance records" pageSize={pageSize}
    keyFor={(row) => (row.employee?._id ?? '') + row.date} empty="No attendance records match this view." />;
}
