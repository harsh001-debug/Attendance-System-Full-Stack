import { describe, expect, it } from 'vitest';
import {
  businessDate, calculateLeaveDeduction, completedStatus, isWorkday, lateArrival, reportRow, summarize, workingMinutes,
} from '../services/attendancePolicy.js';

describe('attendance policy', () => {
  it('floors elapsed minutes even when a session crosses midnight', () => {
    expect(workingMinutes(new Date('2026-12-03T18:28:10Z'), new Date('2026-12-03T18:31:09Z'))).toBe(2);
  });

  it.each([[0, 'ABSENT'], [239, 'ABSENT'], [240, 'HALF_DAY'], [479, 'HALF_DAY'], [480, 'PRESENT']])(
    'classifies %i completed minutes as %s', (minutes, status) => {
      expect(completedStatus(minutes)).toBe(status);
    },
  );

  it('calculates leave only for finalized statuses', () => {
    const date = '2026-12-04';
    const statuses = ['PRESENT', 'HALF_DAY', 'HALF_DAY', 'ABSENT', 'ABSENT', 'IN_PROGRESS', 'NOT_MARKED'];
    const rows = statuses.map((status) => reportRow(date, date, date, { status }));
    expect(calculateLeaveDeduction(rows)).toBe(3);
  });

  it('uses an HR deduction instead of adding it to an automatic deduction', () => {
    const day = '2026-12-04';
    const row = reportRow(day, day, day, { status: 'ABSENT' }, { type: 'HALF_DAY' });
    expect(row).toMatchObject({ status: 'ABSENT', automaticLeaveDeduction: 1, leaveDeduction: 0.5, manualLeaveType: 'HALF_DAY' });
    expect(summarize([row]).leaveDeduction).toBe(0.5);
    const weekend = reportRow('2026-12-05', '2026-12-05', day, null, { type: 'FULL_DAY' });
    expect(weekend).toMatchObject({ status: 'WEEK_OFF', automaticLeaveDeduction: 0, leaveDeduction: 1, manualLeaveType: 'FULL_DAY' });
    expect(summarize([weekend]).leaveDeduction).toBe(1);
  });

  it('recognizes the Kolkata date boundary without using the host timezone', () => {
    expect(businessDate(new Date('2026-12-03T18:29:59Z'))).toBe('2026-12-03');
    expect(businessDate(new Date('2026-12-03T18:30:00Z'))).toBe('2026-12-04');
  });

  it('uses an inclusive grace period through 09:15:00', () => {
    expect(lateArrival(new Date('2026-12-04T03:45:00.000Z'))).toBe(false);
    expect(lateArrival(new Date('2026-12-04T03:45:00.001Z'))).toBe(true);
  });

  it('excludes pre-joining and future dates and derives weekends and absences', () => {
    const today = '2026-12-07';
    const joined = '2026-12-03';
    expect(isWorkday('2026-12-06')).toBe(false);
    expect(reportRow('2026-12-06', today, joined)).toMatchObject({ status: 'WEEK_OFF', leaveDeduction: 0 });
    expect(reportRow('2026-12-04', today, joined)).toMatchObject({ status: 'ABSENT', leaveDeduction: 1 });
    expect(reportRow(today, today, joined)).toMatchObject({ status: 'NOT_MARKED', leaveDeduction: null });
    expect(reportRow('2026-12-08', today, joined)).toBeNull();
    expect(reportRow('2026-12-02', today, joined)).toBeNull();
  });

  it('flags unfinished previous sessions without completed minutes or deductions', () => {
    const row = reportRow('2026-12-03', '2026-12-04', '2026-12-01', { status: 'IN_PROGRESS' });
    expect(row).toMatchObject({ status: 'IN_PROGRESS', needsReview: true, leaveDeduction: null });
    expect(summarize([row])).toMatchObject({ reviewCount: 1, leaveDeduction: 0, totalWorkingMinutes: 0 });
  });
});
