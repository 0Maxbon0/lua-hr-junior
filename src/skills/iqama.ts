export type IqamaStatus = 'expired' | 'critical' | 'warning' | 'notice' | 'safe';

export interface IqamaResult {
  status: IqamaStatus;
  daysRemaining: number;
  message: string;
}

export function checkIqama(expiryDate: string, referenceDate = '2026-08-26'): IqamaResult {
  const expiry = new Date(`${expiryDate}T00:00:00`);
  const reference = new Date(`${referenceDate}T00:00:00`);
  const days = Math.ceil((expiry.getTime() - reference.getTime()) / (1000 * 60 * 60 * 24));

  if (days < 0) {
    return { status: 'expired', daysRemaining: days, message: 'Iqama expired. Renew immediately.' };
  }
  if (days <= 30) {
    return { status: 'critical', daysRemaining: days, message: 'Iqama expires within 30 days.' };
  }
  if (days <= 60) {
    return { status: 'warning', daysRemaining: days, message: 'Iqama expires within 60 days.' };
  }
  if (days <= 90) {
    return { status: 'notice', daysRemaining: days, message: 'Iqama expires within 90 days.' };
  }
  return { status: 'safe', daysRemaining: days, message: 'Iqama is valid.' };
}
