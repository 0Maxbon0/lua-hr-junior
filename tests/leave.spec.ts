import { describe, expect, it } from 'vitest';
import { employees } from '../src/fixtures.js';
import { FixtureBambooHRAdapter } from '../src/integrations/bamboohr.js';
import {
  countDays,
  decideLeave,
  getAnnualEntitlement,
  previewLeave,
  submitLeave,
  validateDateRange,
} from '../src/workflows/leave.js';

const tariq = employees.find((employee) => employee.id === '5002')!;

describe('leave workflow', () => {
  it('applies country entitlement rules', () => {
    expect(getAnnualEntitlement('KSA', 4)).toBe(21);
    expect(getAnnualEntitlement('KSA', 5)).toBe(30);
    expect(getAnnualEntitlement('UAE', 1)).toBe(30);
    expect(getAnnualEntitlement('UAE', 0.5)).toBe(12);
    expect(getAnnualEntitlement('EGY', 0.5)).toBe(15);
    expect(getAnnualEntitlement('EGY', 5)).toBe(21);
    expect(getAnnualEntitlement('EGY', 10)).toBe(30);
    expect(getAnnualEntitlement('JOR', 4)).toBe(14);
    expect(getAnnualEntitlement('JOR', 5)).toBe(21);
  });

  it('counts inclusive leave days', () => {
    expect(countDays('2026-09-01', '2026-09-05')).toBe(5);
    expect(countDays('2026-09-01', '2026-09-01')).toBe(1);
    expect(countDays('2026-09-05', '2026-09-01')).toBe(0);
  });

  it('rejects invalid date ranges', () => {
    expect(validateDateRange('2026-09-01', '2026-09-05')).toBeNull();
    expect(validateDateRange('2026-09-05', '2026-09-01')).toBe('End date must be after start date');
    expect(validateDateRange('invalid', '2026-09-01')).toBe('Invalid date format');
  });

  it('previews leave when the balance is enough', async () => {
    const adapter = new FixtureBambooHRAdapter();
    const result = await previewLeave(tariq, 'annual', '2026-09-01', '2026-09-05', adapter, 'ar');
    expect(result.ok).toBe(true);
    expect(result.requestedDays).toBe(5);
    expect(result.available).toBe(15);
    expect(result.message).toContain('معاينة');
  });

  it('blocks preview when the balance is too low', async () => {
    const adapter = new FixtureBambooHRAdapter();
    const result = await previewLeave(tariq, 'annual', '2026-09-01', '2026-09-30', adapter);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('Insufficient balance');
  });

  it('submits only after the same validation as preview', async () => {
    const adapter = new FixtureBambooHRAdapter();
    const blocked = await submitLeave(tariq, 'annual', '2026-09-01', '2026-09-30', adapter);
    expect(blocked.error).toContain('Insufficient balance');

    const submitted = await submitLeave(tariq, 'annual', '2026-09-01', '2026-09-05', adapter);
    expect(submitted.request?.status).toBe('requested');
    expect(submitted.message).toContain('manager 5001');
  });

  it('stores the manager decision on the request', async () => {
    const adapter = new FixtureBambooHRAdapter();
    const submitted = await submitLeave(tariq, 'annual', '2026-09-01', '2026-09-05', adapter);
    const decided = await decideLeave(
      adapter,
      submitted.request!.id,
      'approved',
      'Coverage is fine'
    );
    expect(decided.request?.status).toBe('approved');
    expect(decided.message).toContain('Coverage is fine');
  });
});
