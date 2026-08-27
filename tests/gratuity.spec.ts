import { describe, expect, it } from 'vitest';
import { calculateGratuity } from '../src/skills/gratuity.js';

describe('gratuity calculator', () => {
  it('calculates KSA employer termination', () => {
    const result = calculateGratuity({
      country: 'KSA',
      hireDate: '2020-01-01',
      terminationDate: '2023-01-01',
      monthlySalary: 10000,
      reason: 'employer_termination',
    });
    expect(result.status).toBe('calculated');
    expect(result.amount).toBeCloseTo(15000, -2);
  });

  it('reduces KSA resignation before 5 years', () => {
    const none = calculateGratuity({
      country: 'KSA',
      hireDate: '2020-01-01',
      terminationDate: '2021-01-01',
      monthlySalary: 10000,
      reason: 'resignation',
    });
    const third = calculateGratuity({
      country: 'KSA',
      hireDate: '2020-01-01',
      terminationDate: '2023-01-01',
      monthlySalary: 10000,
      reason: 'resignation',
    });
    expect(none.amount).toBe(0);
    expect(third.amount).toBeCloseTo(5000, -2);
  });

  it('calculates UAE and Jordan amounts', () => {
    const uae = calculateGratuity({
      country: 'UAE',
      hireDate: '2020-01-01',
      terminationDate: '2023-01-01',
      monthlySalary: 3000,
      reason: 'resignation',
    });
    const jordan = calculateGratuity({
      country: 'JOR',
      hireDate: '2020-01-01',
      terminationDate: '2025-01-01',
      monthlySalary: 1000,
      reason: 'resignation',
    });
    expect(uae.amount).toBeCloseTo(6300, -2);
    expect(jordan.amount).toBeCloseTo(5000, -1);
  });

  it('escalates Egypt instead of guessing', () => {
    const result = calculateGratuity({
      country: 'EGY',
      hireDate: '2020-01-01',
      terminationDate: '2025-01-01',
      monthlySalary: 1000,
      reason: 'resignation',
    });
    expect(result.status).toBe('escalation_required');
  });
});
