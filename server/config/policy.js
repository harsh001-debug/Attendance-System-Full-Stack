export const policy = {
  timezone: 'Asia/Kolkata',
  shiftStart: '09:00',
  shiftEnd: '17:00',
  graceMinutes: 15,
  fullDayMinutes: 480,
  halfDayMinutes: 240,
  workdays: [1, 2, 3, 4, 5],
  deductions: { PRESENT: 0, HALF_DAY: 0.5, ABSENT: 1, WEEK_OFF: 0 },
  manualDeductions: { HALF_DAY: 0.5, FULL_DAY: 1 },
};

export const statuses = ['PRESENT', 'HALF_DAY', 'ABSENT', 'IN_PROGRESS', 'NOT_MARKED', 'WEEK_OFF'];
