import { policy } from '../config/policy.js';

const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: policy.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function localParts(instant) {
  return Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, value]));
}

export function businessDate(instant) {
  const { year, month, day } = localParts(instant);
  return [year, month, day].join('-');
}

export function isWorkday(date, override) {
  return override ?? policy.workdays.includes(new Date(date + 'T00:00:00Z').getUTCDay());
}

export function lateArrival(instant) {
  const { hour, minute, second } = localParts(instant);
  const [startHour, startMinute] = policy.shiftStart.split(':').map(Number);
  const cutoff = ((startHour * 60 + startMinute + policy.graceMinutes) * 60) * 1000;
  const localMilliseconds = ((Number(hour) * 60 + Number(minute)) * 60 + Number(second)) * 1000
    + instant.getUTCMilliseconds();
  return localMilliseconds > cutoff;
}

export function workingMinutes(checkIn, checkOut) {
  return Math.floor((checkOut - checkIn) / 60000);
}

export function completedStatus(minutes) {
  if (minutes >= policy.fullDayMinutes) return 'PRESENT';
  if (minutes >= policy.halfDayMinutes) return 'HALF_DAY';
  return 'ABSENT';
}

export function reportRow(date, today, joiningDate, record, deduction, workingDay = isWorkday(date)) {
  if (date > today || date < joiningDate) return null;
  const status = record?.status ?? missingStatus(date, today, workingDay);
  const automaticLeaveDeduction = policy.deductions[status] ?? null;
  const manualLeaveType = deduction?.type ?? null;
  return {
    date, status,
    checkIn: record?.checkIn ?? null,
    checkOut: record?.checkOut ?? null,
    workingMinutes: record?.workingMinutes ?? 0,
    isLate: record?.isLate ?? false,
    needsReview: status === 'IN_PROGRESS' && date < today,
    automaticLeaveDeduction,
    manualLeaveType,
    leaveDeduction: manualLeaveType ? policy.manualDeductions[manualLeaveType] : automaticLeaveDeduction,
  };
}

function missingStatus(date, today, workingDay) {
  if (!workingDay) return 'WEEK_OFF';
  return date === today ? 'NOT_MARKED' : 'ABSENT';
}

export function calculateLeaveDeduction(rows) {
  return rows.reduce((total, row) => total + (row.leaveDeduction ?? 0), 0);
}

export function summarize(rows) {
  const counts = {};
  let totalWorkingMinutes = 0;
  let workedDays = 0;
  let reviewCount = 0;

  for (const row of rows) {
    counts[row.status] = (counts[row.status] ?? 0) + 1;
    if (row.checkOut) {
      totalWorkingMinutes += row.workingMinutes;
      workedDays++;
    }
    if (row.needsReview) reviewCount++;
  }
  return { counts, totalWorkingMinutes, workedDays, reviewCount, leaveDeduction: calculateLeaveDeduction(rows) };
}
