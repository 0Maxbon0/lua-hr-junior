import type { Employee, LeaveBalance } from './types.js';

export const teamLeadId = '5001';

export const employees: Employee[] = [
  {
    id: '5001',
    name: 'Khaled Hassan',
    nameAr: 'خالد حسن',
    hireDate: '2020-05-10',
    country: 'KSA',
  },
  {
    id: '5002',
    name: 'Tariq Mansoor',
    nameAr: 'طارق منصور',
    hireDate: '2022-01-15',
    country: 'KSA',
    managerId: '5001',
  },
  {
    id: '5003',
    name: 'Fatima Al-Zahra',
    nameAr: 'فاطمة الزهراء',
    hireDate: '2023-03-01',
    country: 'UAE',
    managerId: '5001',
  },
  {
    id: '5004',
    name: 'Omar Farooq',
    nameAr: 'عمر فاروق',
    hireDate: '2024-06-01',
    country: 'EGY',
    managerId: '5001',
  },
  {
    id: '5005',
    name: 'Zaid Abdullah',
    nameAr: 'زيد عبدالله',
    hireDate: '2021-11-01',
    country: 'JOR',
    managerId: '5001',
  },
];

export const leaveBalances: LeaveBalance[] = [
  { employeeId: '5002', leaveType: 'annual', available: 15 },
  { employeeId: '5002', leaveType: 'sick', available: 10 },
  { employeeId: '5002', leaveType: 'emergency', available: 3 },
  { employeeId: '5003', leaveType: 'annual', available: 20 },
  { employeeId: '5003', leaveType: 'sick', available: 8 },
  { employeeId: '5003', leaveType: 'emergency', available: 2 },
  { employeeId: '5004', leaveType: 'annual', available: 12 },
  { employeeId: '5004', leaveType: 'sick', available: 7 },
  { employeeId: '5004', leaveType: 'emergency', available: 2 },
  { employeeId: '5005', leaveType: 'annual', available: 18 },
  { employeeId: '5005', leaveType: 'sick', available: 9 },
  { employeeId: '5005', leaveType: 'emergency', available: 3 },
];

export function teamMembersOf(leadId: string): Employee[] {
  return employees.filter((employee) => employee.managerId === leadId);
}
