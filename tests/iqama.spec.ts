import { describe, it, expect } from 'vitest';
import { checkIqama } from '../src/skills/iqama.js';

describe('iqama check', () => {
  const reference = '2026-08-26';

  it('Expired (past date)', () => {
    const result = checkIqama('2026-08-20', reference);
    expect(result.status).toBe('expired');
    expect(result.daysRemaining).toBeLessThan(0);
  });

  it('Critical (within 30 days)', () => {
    const result = checkIqama('2026-09-10', reference);
    expect(result.status).toBe('critical');
    expect(result.daysRemaining).toBeLessThanOrEqual(30);
    expect(result.daysRemaining).toBeGreaterThan(0);
  });

  it('Warning (31-60 days)', () => {
    const result = checkIqama('2026-10-15', reference);
    expect(result.status).toBe('warning');
    expect(result.daysRemaining).toBeLessThanOrEqual(60);
    expect(result.daysRemaining).toBeGreaterThan(30);
  });

  it('Notice (61-90 days)', () => {
    const result = checkIqama('2026-11-15', reference);
    expect(result.status).toBe('notice');
    expect(result.daysRemaining).toBeLessThanOrEqual(90);
    expect(result.daysRemaining).toBeGreaterThan(60);
  });

  it('Safe (>90 days)', () => {
    const result = checkIqama('2027-01-01', reference);
    expect(result.status).toBe('safe');
    expect(result.daysRemaining).toBeGreaterThan(90);
  });
});
