import { GoogleAuth } from 'google-auth-library';
import type { CheckInRecord, SheetsAdapter } from '../types.js';

function inWeek(timestamp: string, weekStart: string, weekEnd: string): boolean {
  const day = timestamp.slice(0, 10);
  return day >= weekStart && day <= weekEnd;
}

export class FixtureSheetsAdapter implements SheetsAdapter {
  public appendedRows: CheckInRecord[] = [];

  async appendCheckIn(record: CheckInRecord): Promise<{ rowNumber: number }> {
    this.appendedRows.push(record);
    return { rowNumber: this.appendedRows.length };
  }

  async getWeeklyRecords(
    employeeIds: string[],
    weekStart: string,
    weekEnd: string
  ): Promise<CheckInRecord[]> {
    return this.appendedRows.filter(
      (record) =>
        employeeIds.includes(record.employeeId) && inWeek(record.timestamp, weekStart, weekEnd)
    );
  }
}

export class LiveSheetsAdapter implements SheetsAdapter {
  private readonly auth: GoogleAuth;
  private readonly spreadsheetId: string;
  private readonly sheetRange: string;
  private readonly baseUrl = 'https://sheets.googleapis.com/v4/spreadsheets';

  constructor(spreadsheetId: string, sheetRange: string, keyFile: string) {
    this.spreadsheetId = spreadsheetId;
    this.sheetRange = sheetRange;
    this.auth = new GoogleAuth({
      keyFile,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
  }

  private async fetchApi(
    path: string,
    options: RequestInit = {}
  ): Promise<Record<string, unknown>> {
    const client = await this.auth.getClient();
    const authHeaders = await client.getRequestHeaders();
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };

    if (authHeaders instanceof Headers) {
      const auth = authHeaders.get('authorization');
      if (auth) headers['Authorization'] = auth;
    } else if (authHeaders && typeof authHeaders === 'object') {
      for (const [key, value] of Object.entries(authHeaders)) {
        if (value) headers[key] = String(value);
      }
    }

    if (options.headers) {
      if (options.headers instanceof Headers) {
        options.headers.forEach((value, key) => {
          headers[key] = value;
        });
      } else if (Array.isArray(options.headers)) {
        for (const [key, value] of options.headers) {
          headers[key] = value;
        }
      } else {
        Object.assign(headers, options.headers);
      }
    }

    const response = await fetch(`${this.baseUrl}/${this.spreadsheetId}${path}`, {
      ...options,
      headers,
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Google Sheets API error ${response.status}: ${text}`);
    }

    return (await response.json()) as Record<string, unknown>;
  }

  async appendCheckIn(record: CheckInRecord): Promise<{ rowNumber: number }> {
    const data = await this.fetchApi(
      `/values/${encodeURIComponent(this.sheetRange)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        body: JSON.stringify({
          values: [
            [
              record.timestamp,
              record.employeeId,
              record.employeeName,
              record.submittedByEmployeeId,
              record.country,
              record.channel,
              record.accomplishment,
              record.blocker,
              record.rating,
              record.language,
            ],
          ],
        }),
      }
    );

    const updates = data.updates as { updatedRange?: string } | undefined;
    const match = updates?.updatedRange?.match(/!A(\d+)/);
    return { rowNumber: match ? Number(match[1]) : 0 };
  }

  async getWeeklyRecords(
    employeeIds: string[],
    weekStart: string,
    weekEnd: string
  ): Promise<CheckInRecord[]> {
    const sheetName = this.sheetRange.includes('!')
      ? this.sheetRange.split('!')[0]
      : this.sheetRange;
    const data = await this.fetchApi(`/values/${encodeURIComponent(sheetName)}`);
    const allRows = (data.values as unknown[][] | undefined) ?? [];
    if (allRows.length === 0) return [];

    const firstCell = String(allRows[0]?.[0] ?? '')
      .trim()
      .toLowerCase();
    const hasHeader = firstCell === 'timestamp' || firstCell === 'date' || firstCell === 'time';
    const rows = hasHeader ? allRows.slice(1) : allRows;

    return rows.flatMap((row) => {
      const record: CheckInRecord = {
        timestamp: String(row[0] ?? ''),
        employeeId: String(row[1] ?? ''),
        employeeName: String(row[2] ?? ''),
        submittedByEmployeeId: String(row[3] ?? ''),
        country: row[4] as CheckInRecord['country'],
        channel: row[5] as CheckInRecord['channel'],
        accomplishment: String(row[6] ?? ''),
        blocker: String(row[7] ?? ''),
        rating: Number(row[8] ?? 0),
        language: row[9] as CheckInRecord['language'],
      };

      if (!employeeIds.includes(record.employeeId)) return [];
      if (!inWeek(record.timestamp, weekStart, weekEnd)) return [];
      return [record];
    });
  }
}
