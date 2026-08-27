export type Country = 'KSA' | 'UAE' | 'EGY' | 'JOR';
export type LeaveType = 'annual' | 'sick' | 'emergency';
export type Language = 'ar' | 'en';
export type Channel = 'web' | 'whatsapp';
export type LeaveStatus = 'requested' | 'approved' | 'rejected';

export interface Employee {
  id: string;
  name: string;
  nameAr: string;
  hireDate: string;
  country: Country;
  managerId?: string;
}

export interface LeaveBalance {
  employeeId: string;
  leaveType: LeaveType;
  available: number;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  status: LeaveStatus;
  submittedAt: string;
}

export interface CheckInRecord {
  timestamp: string;
  employeeId: string;
  employeeName: string;
  submittedByEmployeeId: string;
  country: Country;
  channel: Channel;
  accomplishment: string;
  blocker: string;
  rating: number;
  language: Language;
}

export interface PolicyDocument {
  id: string;
  country: Country | 'ALL';
  title: string;
  titleAr: string;
  content: string;
  contentAr: string;
  topics: string[];
  source: string;
}

export interface WeeklySummary {
  employeeId: string;
  employeeName: string;
  checkInCount: number;
  averageRating: number;
  accomplishments: string[];
  blockers: string[];
  missingDays: string[];
}

export interface BambooHRAdapter {
  getEmployee(id: string): Promise<Employee | null>;
  getLeaveBalance(employeeId: string, leaveType: LeaveType): Promise<LeaveBalance | null>;
  createLeaveRequest(
    employeeId: string,
    leaveType: LeaveType,
    startDate: string,
    endDate: string
  ): Promise<LeaveRequest>;
  decideLeaveRequest(
    requestId: string,
    decision: 'approved' | 'rejected'
  ): Promise<LeaveRequest | null>;
}

export interface SheetsAdapter {
  appendCheckIn(record: CheckInRecord): Promise<{ rowNumber: number }>;
  getWeeklyRecords(
    employeeIds: string[],
    weekStart: string,
    weekEnd: string
  ): Promise<CheckInRecord[]>;
}
