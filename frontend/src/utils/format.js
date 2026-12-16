const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
});
const monthFormatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });

export const statusLabels = {
  PRESENT: 'Present', HALF_DAY: 'Half day', ABSENT: 'Absent', IN_PROGRESS: 'In progress',
  NOT_MARKED: 'Not marked', WEEK_OFF: 'Day off',
};

export function currentBusinessDate(timezone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type).value).join('-');
}

export function currentMonth(timezone) {
  return currentBusinessDate(timezone).slice(0, 7);
}

export function formatDate(day) {
  return dateFormatter.format(new Date(day + 'T00:00:00Z'));
}

export function formatMonth(month) {
  return monthFormatter.format(new Date(month + '-01T00:00:00Z'));
}

export function formatTime(timestamp, timezone) {
  if (!timestamp) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: timezone, hour: 'numeric', minute: '2-digit', hour12: true,
  }).format(new Date(timestamp));
}

export function duration(minutes = 0) {
  return Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm';
}

export function initials(name) {
  return name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();
}
