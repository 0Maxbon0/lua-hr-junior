import type {
  BambooHRAdapter,
  Country,
  Employee,
  Language,
  LeaveRequest,
  LeaveType,
} from '../types.js';

function yearsOfService(hireDate: string, asOfDate: string): number {
  const start = new Date(hireDate);
  const end = new Date(asOfDate);
  if (end < start) return 0;
  return (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
}

export function getAnnualEntitlement(country: Country, years: number): number {
  if (country === 'KSA') return years < 5 ? 21 : 30;
  if (country === 'UAE') return years >= 1 ? 30 : Math.floor(years * 24);
  if (country === 'EGY') {
    if (years < 1) return 15;
    if (years >= 10) return 30;
    return 21;
  }
  if (country === 'JOR') return years >= 5 ? 21 : 14;
  return 0;
}

export function countDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0;
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export function validateDateRange(startDate: string, endDate: string): string | null {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Invalid date format';
  if (end < start) return 'End date must be after start date';
  return null;
}

export async function previewLeave(
  employee: Employee,
  leaveType: LeaveType,
  startDate: string,
  endDate: string,
  adapter: BambooHRAdapter,
  language: Language = 'en'
): Promise<{ ok: boolean; message: string; requestedDays: number; available: number }> {
  const dateError = validateDateRange(startDate, endDate);
  if (dateError) {
    return { ok: false, message: dateError, requestedDays: 0, available: 0 };
  }

  const requestedDays = countDays(startDate, endDate);
  const balance = await adapter.getLeaveBalance(employee.id, leaveType);
  const available = balance?.available ?? 0;

  if (requestedDays > available) {
    return {
      ok: false,
      requestedDays,
      available,
      message:
        language === 'ar'
          ? `الرصيد غير كاف. المطلوب ${requestedDays} يوم والمتاح ${available} يوم.`
          : `Insufficient balance. Requested ${requestedDays} days, available ${available}.`,
    };
  }

  const entitlement = getAnnualEntitlement(
    employee.country,
    yearsOfService(employee.hireDate, startDate)
  );
  const name = language === 'ar' ? employee.nameAr : employee.name;

  return {
    ok: true,
    requestedDays,
    available,
    message:
      language === 'ar'
        ? `معاينة إجازة ${name}: ${requestedDays} يوم من ${startDate} إلى ${endDate}. الرصيد ${available}. الاستحقاق السنوي ${entitlement} يوم. أكد للتقديم.`
        : `Leave preview for ${name}: ${requestedDays} days from ${startDate} to ${endDate}. Balance ${available}. Annual entitlement ${entitlement} days. Confirm to submit.`,
  };
}

export async function submitLeave(
  employee: Employee,
  leaveType: LeaveType,
  startDate: string,
  endDate: string,
  adapter: BambooHRAdapter,
  language: Language = 'en'
): Promise<{ request?: LeaveRequest; message: string; error?: string }> {
  const preview = await previewLeave(employee, leaveType, startDate, endDate, adapter, language);
  if (!preview.ok) {
    return { error: preview.message, message: preview.message };
  }

  const request = await adapter.createLeaveRequest(employee.id, leaveType, startDate, endDate);
  const routed = employee.managerId
    ? language === 'ar'
      ? ` تم تحويل الطلب للمدير ${employee.managerId}.`
      : ` Routed to manager ${employee.managerId}.`
    : language === 'ar'
      ? ' لا يوجد مدير مسجل. حول الطلب للموارد البشرية.'
      : ' No manager assigned. Escalate to HR.';

  return {
    request,
    message:
      language === 'ar'
        ? `تم تقديم طلب الإجازة ${request.id} بحالة requested.${routed}`
        : `Leave request ${request.id} submitted with status requested.${routed}`,
  };
}

export async function decideLeave(
  adapter: BambooHRAdapter,
  requestId: string,
  decision: 'approved' | 'rejected',
  reason?: string,
  language: Language = 'en'
): Promise<{ request?: LeaveRequest; message: string; error?: string }> {
  const request = await adapter.decideLeaveRequest(requestId, decision);
  if (!request) {
    const message = language === 'ar' ? 'طلب الإجازة غير موجود.' : 'Leave request not found.';
    return { error: message, message };
  }

  const reasonText = reason ? (language === 'ar' ? ` السبب: ${reason}` : ` Reason: ${reason}`) : '';
  return {
    request,
    message:
      language === 'ar'
        ? `تم ${decision === 'approved' ? 'قبول' : 'رفض'} طلب ${request.id}.${reasonText}`
        : `Leave request ${request.id} ${decision}.${reasonText}`,
  };
}
