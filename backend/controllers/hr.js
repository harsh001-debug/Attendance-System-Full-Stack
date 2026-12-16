import { attendanceReports, dashboard, employees } from '../services/reports.js';
import { filters } from '../utils/validation.js';
import { applyBulkLeaveDeduction, changeLeaveDeduction } from '../services/leaveDeductions.js';

export function hrDashboard(clock) {
  return async (_req, res) => res.json({ data: await dashboard(clock()) });
}

export function hrLeaveDeduction(clock, remove = false) {
  return async (req, res) => {
    await changeLeaveDeduction({
      employee: req.params.employee,
      date: req.params.date,
      type: remove ? null : req.body?.type ?? '',
      setBy: req.user._id,
      now: clock(),
    });
    res.status(204).end();
  };
}

export function hrBulkLeaveDeduction(clock) {
  return async (req, res) => {
    const { date, type } = req.body ?? {};
    const employeeCount = await applyBulkLeaveDeduction({ date, type, setBy: req.user._id, now: clock() });
    res.json({ data: { date, employeeCount } });
  };
}

export function directory(clock) {
  return async (req, res) => {
    const options = filters(req.query, clock(), ['employee', 'search']);
    res.json({ data: { employees: await employees(options) } });
  };
}

function attendanceEmployee({ _id, employeeId, name }) {
  return { _id, employeeId, name };
}

export function hrReport(kind, clock) {
  return async (req, res) => {
    const now = clock();
    const allowed = ['month', 'employee', 'search'];
    if (kind === 'attendance') allowed.push('status');
    const options = filters(req.query, now, allowed);
    const reports = await attendanceReports(await employees(options), options.month, now);
    const data = kind === 'attendance'
      ? { records: reports.flatMap(({ employee, rows }) => rows
        .filter((row) => !options.status || row.status === options.status)
        .map((row) => ({ ...row, employee: attendanceEmployee(employee) }))).sort((a, b) => b.date.localeCompare(a.date)) }
      : { reports: reports.map(({ employee, summary }) => ({ employee: attendanceEmployee(employee), ...summary })) };
    res.json({ data: { month: options.month, ...data } });
  };
}
