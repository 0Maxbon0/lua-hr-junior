import type { BambooHRAdapter, Employee, LeaveBalance, LeaveRequest, LeaveType } from '../types.js';
import { employees, leaveBalances } from '../fixtures.js';

function getTimeOffTypeId(leaveType: LeaveType): number {
  if (leaveType === 'annual') {
    return Number(
      process.env.BAMBOOHR_TIME_OFF_TYPE_ANNUAL_ID || process.env.BAMBOOHR_ANNUAL_TYPE_ID || '78'
    );
  }
  if (leaveType === 'sick') {
    return Number(
      process.env.BAMBOOHR_TIME_OFF_TYPE_SICK_ID || process.env.BAMBOOHR_SICK_TYPE_ID || '79'
    );
  }
  if (leaveType === 'emergency') {
    return Number(
      process.env.BAMBOOHR_TIME_OFF_TYPE_EMERGENCY_ID ||
        process.env.BAMBOOHR_EMERGENCY_TYPE_ID ||
        '77'
    );
  }
  return 78;
}

export class FixtureBambooHRAdapter implements BambooHRAdapter {
  public lastRequest: LeaveRequest | null = null;
  private readonly requests = new Map<string, LeaveRequest>();
  private nextId = 1;

  async getEmployee(id: string): Promise<Employee | null> {
    return employees.find((employee) => employee.id === id) ?? null;
  }

  async getLeaveBalance(employeeId: string, leaveType: LeaveType): Promise<LeaveBalance | null> {
    return (
      leaveBalances.find(
        (balance) => balance.employeeId === employeeId && balance.leaveType === leaveType
      ) ?? null
    );
  }

  async createLeaveRequest(
    employeeId: string,
    leaveType: LeaveType,
    startDate: string,
    endDate: string
  ): Promise<LeaveRequest> {
    const request: LeaveRequest = {
      id: `req-${this.nextId}`,
      employeeId,
      leaveType,
      startDate,
      endDate,
      status: 'requested',
      submittedAt: new Date().toISOString(),
    };
    this.nextId += 1;
    this.requests.set(request.id, request);
    this.lastRequest = request;
    return request;
  }

  async decideLeaveRequest(
    requestId: string,
    decision: 'approved' | 'rejected'
  ): Promise<LeaveRequest | null> {
    const request = this.requests.get(requestId);
    if (!request) return null;
    const updated = { ...request, status: decision };
    this.requests.set(requestId, updated);
    this.lastRequest = updated;
    return updated;
  }
}

interface BambooEmployeeResponse {
  id?: string;
  firstName?: string;
  lastName?: string;
  hireDate?: string;
  country?: string;
  supervisorId?: string;
}

interface BambooBalanceItem {
  timeOffType?: string | { id?: string; name?: string };
  name?: string;
  balance?: string | number;
}

function countryFromBamboo(value: string | undefined): Employee['country'] {
  const normalized = (value ?? '').toUpperCase();
  if (normalized.includes('SAUDI') || normalized === 'KSA' || normalized === 'SA') return 'KSA';
  if (normalized.includes('EMIRATES') || normalized === 'UAE' || normalized === 'AE') return 'UAE';
  if (normalized.includes('EGYPT') || normalized === 'EGY' || normalized === 'EG') return 'EGY';
  if (normalized.includes('JORDAN') || normalized === 'JOR' || normalized === 'JO') return 'JOR';
  return 'KSA';
}

export class LiveBambooHRAdapter implements BambooHRAdapter {
  private readonly authHeader: string;
  private readonly baseUrl: string;

  constructor(companyDomain: string, apiKey: string) {
    this.baseUrl = `https://${companyDomain}.bamboohr.com/api/v1`;
    this.authHeader = `Basic ${Buffer.from(`${apiKey}:x`).toString('base64')}`;
  }

  private async fetchApi(path: string, options: RequestInit = {}): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: this.authHeader,
        ...options.headers,
      },
      signal: AbortSignal.timeout(10000),
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`BambooHR API error ${response.status}: ${text}`);
    }

    const text = await response.text();
    return text ? (JSON.parse(text) as unknown) : null;
  }

  async getEmployee(id: string): Promise<Employee | null> {
    const data = (await this.fetchApi(
      `/employees/${id}?fields=firstName,lastName,hireDate,country,supervisorId`
    )) as BambooEmployeeResponse | null;
    if (!data || !data.id) return null;

    const country = countryFromBamboo(data?.country);
    const name = `${data.firstName ?? ''} ${data.lastName ?? ''}`.trim() || id;
    return {
      id: String(data.id),
      name,
      nameAr: name,
      hireDate: data.hireDate ?? '1970-01-01',
      country,
      managerId: data.supervisorId ? String(data.supervisorId) : undefined,
    };
  }

  async getLeaveBalance(employeeId: string, leaveType: LeaveType): Promise<LeaveBalance | null> {
    const today = new Date().toISOString().slice(0, 10);
    const data = await this.fetchApi(`/employees/${employeeId}/time_off/calculator?end=${today}`);
    const items = Array.isArray(data) ? (data as BambooBalanceItem[]) : [];
    const targetTypeId = getTimeOffTypeId(leaveType);
    const match = items.find((item) => {
      const typeId = typeof item.timeOffType === 'object' ? item.timeOffType?.id : item.timeOffType;
      const typeName = typeof item.timeOffType === 'object' ? item.timeOffType?.name : item.name;
      const name = `${typeName ?? item.name ?? ''}`.toLowerCase();
      return (
        (targetTypeId && String(typeId) === String(targetTypeId)) ||
        name.includes(leaveType) ||
        (leaveType === 'annual' && name.includes('holiday')) ||
        (leaveType === 'emergency' && name.includes('bereavement'))
      );
    });
    if (!match) return null;

    return {
      employeeId,
      leaveType,
      available: Number(match.balance ?? 0),
    };
  }

  async createLeaveRequest(
    employeeId: string,
    leaveType: LeaveType,
    startDate: string,
    endDate: string
  ): Promise<LeaveRequest> {
    const data = (await this.fetchApi(`/employees/${employeeId}/time_off/request`, {
      method: 'PUT',
      body: JSON.stringify({
        status: 'requested',
        start: startDate,
        end: endDate,
        timeOffTypeId: getTimeOffTypeId(leaveType),
      }),
    })) as { id?: string } | null;

    return {
      id: data?.id ? String(data.id) : `live-${Date.now()}`,
      employeeId,
      leaveType,
      startDate,
      endDate,
      status: 'requested',
      submittedAt: new Date().toISOString(),
    };
  }

  async decideLeaveRequest(
    requestId: string,
    decision: 'approved' | 'rejected'
  ): Promise<LeaveRequest | null> {
    await this.fetchApi(`/time_off/requests/${requestId}/status`, {
      method: 'PUT',
      body: JSON.stringify({
        status: decision === 'rejected' ? 'denied' : 'approved',
      }),
    });

    return {
      id: requestId,
      employeeId: '',
      leaveType: 'annual',
      startDate: '',
      endDate: '',
      status: decision,
      submittedAt: new Date().toISOString(),
    };
  }
}
