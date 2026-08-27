import type { CheckInRecord, Employee, SheetsAdapter, WeeklySummary } from '../types.js';

export function validateCheckIn(data: {
  accomplishment?: string;
  blocker?: string;
  rating?: number;
}): string | null {
  if (
    data.rating === undefined ||
    !Number.isInteger(data.rating) ||
    data.rating < 1 ||
    data.rating > 5
  ) {
    return 'Rating must be an integer between 1 and 5';
  }
  if (!data.accomplishment || data.accomplishment.trim().length === 0) {
    return 'Accomplishment is required';
  }
  if (!data.blocker || data.blocker.trim().length === 0) {
    return 'Blocker is required. Use None if there is no blocker.';
  }
  return null;
}

export function canSubmitFor(teamLead: Employee, target: Employee): boolean {
  return target.managerId === teamLead.id;
}

export async function submitCheckIn(
  record: CheckInRecord,
  adapter: SheetsAdapter
): Promise<{ rowNumber: number; message: string }> {
  const result = await adapter.appendCheckIn(record);
  return { rowNumber: result.rowNumber, message: 'Check-in submitted successfully.' };
}

function workdays(weekStart: string, weekEnd: string, country: Employee['country']): string[] {
  const days: string[] = [];
  const current = new Date(`${weekStart}T00:00:00`);
  const end = new Date(`${weekEnd}T00:00:00`);

  while (current <= end) {
    const day = current.getDay();
    const isWorkday = country === 'KSA' ? day !== 5 && day !== 6 : day !== 0 && day !== 6;
    if (isWorkday) {
      const month = String(current.getMonth() + 1).padStart(2, '0');
      const dayOfMonth = String(current.getDate()).padStart(2, '0');
      days.push(`${current.getFullYear()}-${month}-${dayOfMonth}`);
    }
    current.setDate(current.getDate() + 1);
  }

  return days;
}

export async function getWeeklySummary(
  teamMembers: Employee[],
  weekStart: string,
  weekEnd: string,
  adapter: SheetsAdapter
): Promise<WeeklySummary[]> {
  const memberIds = teamMembers.map((member) => member.id);
  const records = await adapter.getWeeklyRecords(memberIds, weekStart, weekEnd);

  return teamMembers.map((member) => {
    const memberRecords = records.filter((record) => record.employeeId === member.id);
    const ratings = memberRecords.map((record) => record.rating);
    const averageRating =
      ratings.length === 0
        ? 0
        : Math.round((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length) * 100) /
          100;
    const checkedDates = new Set(memberRecords.map((record) => record.timestamp.slice(0, 10)));

    return {
      employeeId: member.id,
      employeeName: member.name,
      checkInCount: memberRecords.length,
      averageRating,
      accomplishments: memberRecords.map((record) => record.accomplishment),
      blockers: memberRecords
        .map((record) => record.blocker)
        .filter((blocker) => blocker.trim().toLowerCase() !== 'none'),
      missingDays: workdays(weekStart, weekEnd, member.country).filter(
        (day) => !checkedDates.has(day)
      ),
    };
  });
}
