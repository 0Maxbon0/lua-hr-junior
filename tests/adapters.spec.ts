import { describe, expect, it } from 'vitest';
import { FixtureBambooHRAdapter } from '../src/integrations/bamboohr.js';
import { FixtureSheetsAdapter } from '../src/integrations/googleSheets.js';
import type { CheckInRecord } from '../src/types.js';

const checkIn: CheckInRecord = {
  timestamp: '2026-08-26T09:00:00.000Z',
  employeeId: '5003',
  employeeName: 'Fatima Al-Zahra',
  submittedByEmployeeId: '5001',
  country: 'UAE',
  channel: 'web',
  accomplishment: 'Work',
  blocker: 'None',
  rating: 4,
  language: 'en',
};

describe('BambooHR fixture adapter', () => {
  it('loads a known employee and leave balance', async () => {
    const adapter = new FixtureBambooHRAdapter();
    const employee = await adapter.getEmployee('5002');
    const missing = await adapter.getEmployee('9999');
    const balance = await adapter.getLeaveBalance('5002', 'annual');

    expect(employee?.name).toBe('Tariq Mansoor');
    expect(missing).toBeNull();
    expect(balance?.available).toBe(15);
  });

  it('creates leave as requested then applies a manager decision', async () => {
    const adapter = new FixtureBambooHRAdapter();
    const created = await adapter.createLeaveRequest('5002', 'annual', '2026-09-01', '2026-09-05');
    const decided = await adapter.decideLeaveRequest(created.id, 'rejected');

    expect(created.status).toBe('requested');
    expect(decided?.status).toBe('rejected');
    expect(adapter.lastRequest?.status).toBe('rejected');
  });
});

describe('Google Sheets fixture adapter', () => {
  it('stores rows and filters by employee and week dates', async () => {
    const adapter = new FixtureSheetsAdapter();
    await adapter.appendCheckIn(checkIn);
    await adapter.appendCheckIn({
      ...checkIn,
      employeeId: '5002',
      employeeName: 'Tariq Mansoor',
      country: 'KSA',
      timestamp: '2026-08-28T22:00:00.000Z',
    });

    const tariqRows = await adapter.getWeeklyRecords(['5002'], '2026-08-24', '2026-08-28');
    expect(tariqRows).toHaveLength(1);
    expect(tariqRows[0]?.employeeId).toBe('5002');
  });
});
