import type { Country } from '../types.js';

export type TerminationReason =
  'employer_termination' | 'resignation' | 'mutual_agreement' | 'contract_expiry';

export interface GratuityParams {
  country: Country;
  hireDate: string;
  terminationDate: string;
  monthlySalary: number;
  reason: TerminationReason;
}

export interface GratuityResult {
  status: 'calculated' | 'escalation_required';
  amount?: number;
  currency?: string;
  yearsOfService?: number;
  breakdown?: string;
  escalationReason?: string;
}

function yearsBetween(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (end < start) return 0;
  return (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
}

function currencyFor(country: Country): string {
  if (country === 'KSA') return 'SAR';
  if (country === 'UAE') return 'AED';
  if (country === 'EGY') return 'EGP';
  return 'JOD';
}

export function calculateGratuity(params: GratuityParams): GratuityResult {
  const years = yearsBetween(params.hireDate, params.terminationDate);
  const currency = currencyFor(params.country);

  if (params.country === 'KSA') {
    let multiplier = 1;
    if (params.reason === 'resignation') {
      if (years < 2) multiplier = 0;
      else if (years < 5) multiplier = 1 / 3;
      else if (years < 10) multiplier = 2 / 3;
    }

    const firstFive = Math.min(years, 5);
    const afterFive = Math.max(0, years - 5);
    const amount =
      (firstFive * 0.5 * params.monthlySalary + afterFive * params.monthlySalary) * multiplier;

    return {
      status: 'calculated',
      amount: Math.round(amount * 100) / 100,
      currency,
      yearsOfService: Math.round(years * 100) / 100,
      breakdown: `KSA: ${firstFive.toFixed(2)} years at half month, ${afterFive.toFixed(2)} years at full month, multiplier ${multiplier.toFixed(2)}.`,
    };
  }

  if (params.country === 'UAE') {
    if (years < 1) {
      return {
        status: 'calculated',
        amount: 0,
        currency,
        yearsOfService: Math.round(years * 100) / 100,
        breakdown: 'UAE: less than 1 year, no gratuity.',
      };
    }

    const dailyRate = params.monthlySalary / 30;
    const firstFive = Math.min(years, 5);
    const afterFive = Math.max(0, years - 5);
    let amount = firstFive * 21 * dailyRate + afterFive * 30 * dailyRate;
    amount = Math.min(amount, params.monthlySalary * 24);

    return {
      status: 'calculated',
      amount: Math.round(amount * 100) / 100,
      currency,
      yearsOfService: Math.round(years * 100) / 100,
      breakdown: `UAE: ${firstFive.toFixed(2)} years at 21 days, ${afterFive.toFixed(2)} years at 30 days.`,
    };
  }

  if (params.country === 'JOR') {
    const amount = years * params.monthlySalary;
    return {
      status: 'calculated',
      amount: Math.round(amount * 100) / 100,
      currency,
      yearsOfService: Math.round(years * 100) / 100,
      breakdown: 'Jordan: one month per year if not covered by social security.',
    };
  }

  return {
    status: 'escalation_required',
    escalationReason: `No simple formula for ${params.country}. Escalate to HR.`,
  };
}
