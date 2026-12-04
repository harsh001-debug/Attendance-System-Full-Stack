import { useCallback, useState } from 'react';
import { RequestState } from '../../components/Feedback.jsx';
import { MonthFilter, SearchFilter, StatusFilter } from '../../components/Filters.jsx';
import { AttendanceTable, DataTable, EmployeeCell, PageHeading } from '../../components/Presentation.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import { hr } from '../../services/api.js';
import { currentMonth, duration, formatMonth } from '../../utils/format.js';
import { useAuth } from '../../context/authContext.js';

const directoryColumns = [
  ['Employee', (row) => <EmployeeCell employee={row} />],
  ['Work email', (row) => row.email],
  ['Department', (row) => row.department],
  ['Designation', (row) => row.designation],
];
const reportColumns = [
  ['Employee', (row) => <EmployeeCell employee={row.employee} />],
  ['Present', (row) => row.counts.PRESENT ?? 0],
  ['Half days', (row) => row.counts.HALF_DAY ?? 0],
  ['Absent', (row) => row.counts.ABSENT ?? 0],
  ['Worked hours', (row) => duration(row.totalWorkingMinutes)],
  ['Needs review', (row) => row.reviewCount],
  ['Leave deduction', (row) => <strong className="deduction">{row.leaveDeduction} d</strong>],
];
const views = {
  employees: ['Employee directory', 'Search employees by name, ID, email, department, or designation.'],
  attendance: ['Attendance records', 'Review check-ins, completed shifts, and recorded or derived statuses.'],
  reports: ['Monthly reports', 'Review each employee’s attendance summary and leave deduction.'],
};
const loadDirectory = (signal) => hr.employees({}, signal);

function Results({ kind, data }) {
  if (kind === 'attendance') return <AttendanceTable rows={data.records} showEmployee />;
  if (kind === 'employees') return <DataTable rows={data.employees} columns={directoryColumns}
    label="Employee directory" keyFor={(row) => row._id} empty="No employees match your search." />;
  return <DataTable rows={data.reports} columns={reportColumns} label="Monthly attendance and leave deductions"
    keyFor={(row) => row.employee._id} empty="No employees match these filters." />;
}

export default function HrData({ kind }) {
  const { timezone } = useAuth();
  const [month, setMonth] = useState(() => currentMonth(timezone));
  const [employee, setEmployee] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const listing = kind === 'employees';
  const directory = useRequest(listing ? null : loadDirectory);
  const request = useCallback((signal) => hr[kind]({
    month: listing ? undefined : month,
    employee: employee || undefined,
    status: status || undefined,
    search: search || undefined,
  }, signal), [kind, listing, month, employee, status, search]);
  const state = useRequest(request);
  const [title, description] = views[kind];

  return <>
    <PageHeading title={title} description={description} />
    <section className="panel">
      <div className="filters">
        <SearchFilter onSearch={setSearch} />
        {!listing && <>
          <MonthFilter value={month} onChange={setMonth} />
          <label className="field">Employee
            <select value={employee} onChange={(event) => setEmployee(event.target.value)}>
              <option value="">All employees</option>
              {directory.data?.employees.map((person) =>
                <option key={person._id} value={person._id}>{person.name} ({person.employeeId})</option>)}
            </select>
          </label>
        </>}
        {kind === 'attendance' && <StatusFilter value={status} onChange={setStatus} />}
      </div>
      {!listing && directory.error && <div className="panel-feedback">
        <RequestState state={directory}>{() => null}</RequestState>
      </div>}
      {!listing && <div className="section-heading"><h2>{formatMonth(month)}</h2></div>}
      <RequestState state={state}>{(data) => <Results kind={kind} data={data} />}</RequestState>
    </section>
  </>;
}
