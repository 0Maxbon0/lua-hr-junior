import { describe, expect, it } from 'vitest';
import { employees } from '../src/fixtures.js';
import { FixtureSheetsAdapter } from '../src/integrations/googleSheets.js';
import type { CheckInRecord } from '../src/types.js';
import {
  canSubmitFor,
  getWeeklySummary,
  submitCheckIn,
  validateCheckIn,
} from '../src/workflows/performance.js';

const khaled = employees.find((employee) => employee.id === '5001')!;
const fatima = employees.find((employee) => employee.id === '5003')!;
const tariq = employees.find((employee) => employee.id === '5002')!;

function record(overrides: Partial<CheckInRecord> = {}): CheckInRecord {
  return {
    timestamp: '2026-08-26T09:00:00.000Z',
    employeeId: fatima.id,
    employeeName: fatima.name,
    submittedByEmployeeId: khaled.id,
    country: fatima.country,
    channel: 'web',
    accomplishment: 'Completed the weekly report',
    blocker: 'None',
    rating: 4,
    language: 'en',
    ...overrides,
  };
}

describe('performance workflow', () => {
  it('validates rating and required text', () => {
    expect(validateCheckIn({ accomplishment: 'Work', blocker: 'None', rating: 4 })).toBeNull();
    expect(validateCheckIn({ accomplishment: 'Work', blocker: 'None', rating: 0 })).toContain(
      'Rating'
    );
    expect(validateCheckIn({ accomplishment: 'Work', blocker: 'None', rating: 6 })).toContain(
      'Rating'
    );
    expect(validateCheckIn({ accomplishment: '  ', blocker: 'None', rating: 4 })).toContain(
      'Accomplishment'
    );
    expect(validateCheckIn({ accomplishment: 'Work', blocker: '  ', rating: 4 })).toContain(
      'Blocker'
    );
  });

  it('allows only the team lead to submit for a team member', () => {
    expect(canSubmitFor(khaled, fatima)).toBe(true);
    expect(canSubmitFor(fatima, tariq)).toBe(false);
  });

  it('appends a check-in row', async () => {
    const adapter = new FixtureSheetsAdapter();
    const result = await submitCheckIn(record(), adapter);
    expect(result.rowNumber).toBe(1);
    expect(adapter.appendedRows[0]?.submittedByEmployeeId).toBe('5001');
  });

  it('builds a factual weekly summary including the last day', async () => {
    const adapter = new FixtureSheetsAdapter();
    await adapter.appendCheckIn(
      record({ timestamp: '2026-08-26T09:00:00.000Z', accomplishment: 'Task A' })
    );
    await adapter.appendCheckIn(
      record({
        timestamp: '2026-08-28T18:00:00.000Z',
        accomplishment: 'Task B',
        blocker: 'Waiting on vendor',
        rating: 5,
      })
    );

    const summaries = await getWeeklySummary([fatima], '2026-08-24', '2026-08-28', adapter);
    expect(summaries[0]?.checkInCount).toBe(2);
    expect(summaries[0]?.averageRating).toBe(4.5);
    expect(summaries[0]?.accomplishments).toEqual(['Task A', 'Task B']);
    expect(summaries[0]?.blockers).toEqual(['Waiting on vendor']);
  });

  it('lists missing KSA workdays when no check-ins exist', async () => {
    const adapter = new FixtureSheetsAdapter();
    const summaries = await getWeeklySummary([tariq], '2026-08-23', '2026-08-29', adapter);
    expect(summaries[0]?.missingDays).toContain('2026-08-23');
    expect(summaries[0]?.missingDays).toContain('2026-08-27');
    expect(summaries[0]?.missingDays).not.toContain('2026-08-28');
  });
});
