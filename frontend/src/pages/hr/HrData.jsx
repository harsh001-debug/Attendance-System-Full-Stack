import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { Failure, ProgressIcon, RequestState, Success } from '../../components/Feedback.jsx';
import { TableLoading } from '../../components/LoadingStates.jsx';
import { MonthFilter, SearchFilter, StatusFilter } from '../../components/Filters.jsx';
import { AttendanceTable, DataTable, EmployeeCell, PageHeading } from '../../components/Presentation.jsx';
import { useRequest } from '../../hooks/useRequest.js';
import { hr } from '../../services/api.js';
import { currentBusinessDate, currentMonth, duration, formatDate } from '../../utils/format.js';
import { useAuth } from '../../context/authContext.js';
import LeaveDeductionEditor from './LeaveDeductionEditor.jsx';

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
  employees: 'Employee directory',
  attendance: 'Attendance records',
  reports: 'Monthly reports',
};
const loadDirectory = (signal) => hr.employees({}, signal);

function Results({ kind, data, onEditDeduction }) {
  if (kind === 'attendance') return <AttendanceTable rows={data.records} showEmployee onEditDeduction={onEditDeduction} />;
  if (kind === 'employees') return <DataTable rows={data.employees} columns={directoryColumns}
    label="Employee directory" keyFor={(row) => row._id} empty="No employees match your search." />;
  return <DataTable rows={data.reports} columns={reportColumns} label="Monthly attendance and leave deductions"
    keyFor={(row) => row.employee._id} empty="No employees match these filters." />;
}

function deductionNotice(type, batch) {
  if (batch) {
    const { date, employeeCount } = batch;
    if (!employeeCount) return 'No employees were eligible on ' + formatDate(date) + '.';
    return 'Deduction applied to ' + employeeCount + (employeeCount === 1 ? ' employee' : ' employees') +
      ' for ' + formatDate(date) + '.';
  }
  return type ? 'Leave deduction saved.' : 'Automatic deduction restored.';
}

export default function HrData({ kind }) {
  const { timezone } = useAuth();
  const [month, setMonth] = useState(() => currentMonth(timezone));
  const [employee, setEmployee] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  const listing = kind === 'employees';
  const directory = useRequest(listing ? null : loadDirectory);
  const request = useCallback((signal) => hr[kind]({
    month: listing ? undefined : month,
    employee: employee || undefined,
    status: status || undefined,
    search: search || undefined,
  }, signal), [kind, listing, month, employee, status, search]);
  const state = useRequest(request);
  const title = views[kind];

  function openDeduction(row = null) {
    setNotice('');
    setEditing({ row });
  }

  const headingAction = {
    reports: <Link className="button button-secondary" to="/hr/attendance">Set leave deductions</Link>,
    attendance: <button className="button button-secondary" type="button" onClick={() => openDeduction()}>
      Set for all employees
    </button>,
  };

  return <>
    <PageHeading title={title} aside={headingAction[kind]} />
    {notice && <Success message={notice} />}
    <section className="panel">
      <div className="filters">
        <SearchFilter onSearch={setSearch} />
        {!listing && <>
          <MonthFilter value={month} onChange={setMonth} />
          <label className="field">
            <span className="inline-flex items-center gap-2">Employee {directory.loading && <ProgressIcon size={14} />}</span>
            <select value={employee} onChange={(event) => setEmployee(event.target.value)}
              disabled={directory.loading} aria-busy={directory.loading}>
              <option value="">{directory.loading ? 'Loading employees…' : 'All employees'}</option>
              {directory.data?.employees.map((person) =>
                <option key={person._id} value={person._id}>{person.name} ({person.employeeId})</option>)}
            </select>
          </label>
        </>}
        {kind === 'attendance' && <>
          <StatusFilter value={status} onChange={setStatus} />
          <p className="filter-note">Times in {timezone}</p>
        </>}
      </div>
      {!listing && directory.error && <div className="panel-feedback">
        <Failure message={directory.error} retry={directory.retry} />
      </div>}
      <RequestState state={state} fallback={<TableLoading label={'Loading ' + title.toLowerCase() + '…'} />}>
        {(data) => <Results kind={kind} data={data} onEditDeduction={openDeduction} />}
      </RequestState>
    </section>
    {editing && <LeaveDeductionEditor row={editing.row} latestDate={currentBusinessDate(timezone)}
      onClose={() => setEditing(null)} onSave={(type, batch) => {
      setEditing(null);
      setNotice(deductionNotice(type, batch));
      state.retry();
    }} />}
  </>;
}
