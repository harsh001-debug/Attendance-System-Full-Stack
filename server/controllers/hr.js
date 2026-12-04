import { attendanceReports, dashboard, employees } from '../services/reports.js';
import { filters } from '../utils/validation.js';

export function hrDashboard(clock) {
  return async (_req, res) => res.json({ data: await dashboard(clock()) });
}

export function directory(clock) {
  return async (req, res) => {
    const options = filters(req.query, clock(), ['employee', 'search']);
    res.json({ data: { employees: await employees(options) } });
  };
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
        .map((row) => ({ ...row, employee }))).sort((a, b) => b.date.localeCompare(a.date)) }
      : { reports: reports.map(({ employee, summary }) => ({ employee, ...summary })) };
    res.json({ data: { month: options.month, ...data } });
  };
}
