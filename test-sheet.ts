import './src/config.js';
import fs from 'node:fs';
import path from 'node:path';
import { LiveSheetsAdapter } from './src/integrations/googleSheets.js';
import { FixtureBambooHRAdapter } from './src/integrations/bamboohr.js';
import { getWeeklySummary, submitCheckIn } from './src/workflows/performance.js';

// Auto-load .env if present and environment variables not yet set
if (fs.existsSync('.env')) {
  const envContent = fs.readFileSync('.env', 'utf-8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const [key, ...rest] = trimmed.split('=');
      const val = rest.join('=').trim();
      if (!process.env[key.trim()]) {
        process.env[key.trim()] = val;
      }
    }
  }
}

async function main() {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  const sheetRange = process.env.GOOGLE_SHEET_RANGE || 'DailyCheckIns!A1';
  let credentialsPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    path.resolve(process.cwd(), 'service-account-key.json');

  if (!spreadsheetId) {
    throw new Error('GOOGLE_SPREADSHEET_ID is missing from .env');
  }

  if (!fs.existsSync(credentialsPath)) {
    const files = fs.readdirSync(process.cwd());
    const jsonMatch = files.find(
      (f) =>
        f.endsWith('.json') &&
        !f.startsWith('package') &&
        !f.startsWith('tsconfig') &&
        !f.startsWith('.prettier')
    );
    if (jsonMatch) {
      credentialsPath = path.resolve(process.cwd(), jsonMatch);
    } else {
      throw new Error(
        `Google credentials file not found. Place your service account JSON file in the project root or set GOOGLE_APPLICATION_CREDENTIALS.`
      );
    }
  }

  const sheetsAdapter = new LiveSheetsAdapter(spreadsheetId, sheetRange, credentialsPath);
  const bambooAdapter = new FixtureBambooHRAdapter();

  console.log('--- Testing Live Google Sheets Daily Performance Workflow ---\n');

  // 1. Submit Daily Check-In
  console.log('1. Submitting team check-in for Tariq Mansoor (rating 5/5)...');
  const checkInResult = await submitCheckIn(
    {
      timestamp: new Date().toISOString(),
      employeeId: '5002',
      employeeName: 'Tariq Mansoor',
      submittedByEmployeeId: '5001',
      country: 'KSA',
      channel: 'web',
      accomplishment: 'Closed 3 enterprise client onboarding tickets',
      blocker: 'None',
      rating: 5,
      language: 'en',
    },
    sheetsAdapter
  );

  console.log(`Message: ${checkInResult.message}`);
  console.log(`Appended to Google Sheet row: ${checkInResult.rowNumber}\n`);

  // 2. Fetch Weekly Performance Summary from Google Sheet
  console.log('2. Querying live Google Sheet and generating Weekly Performance Summary...');
  const directReports = [
    await bambooAdapter.getEmployee('5002'),
    await bambooAdapter.getEmployee('5003'),
  ].filter(Boolean) as (typeof bambooAdapter extends {
    getEmployee: (...args: any[]) => Promise<infer R>;
  }
    ? NonNullable<R>
    : never)[];

  const weeklySummary = await getWeeklySummary(
    directReports,
    '2026-08-24',
    '2026-08-28',
    sheetsAdapter
  );

  console.log(`Summary generated for ${weeklySummary.length} direct report(s):`);
  console.log(JSON.stringify(weeklySummary, null, 2));

  console.log('\nDaily Performance Workflow verified against Google Sheets successfully.');
}

main().catch(console.error);
