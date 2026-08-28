import { getConfig } from '../src/config.js';
import { FixtureBambooHRAdapter, LiveBambooHRAdapter } from '../src/integrations/bamboohr.js';
import { FixtureSheetsAdapter, LiveSheetsAdapter } from '../src/integrations/googleSheets.js';
import { employees } from '../src/fixtures.js';
import { searchHRKnowledge } from '../src/knowledge.js';
import { calculateGratuity } from '../src/skills/gratuity.js';
import { checkIqama } from '../src/skills/iqama.js';
import type { BambooHRAdapter, SheetsAdapter } from '../src/types.js';
import { decideLeave, previewLeave, submitLeave } from '../src/workflows/leave.js';
import { getWeeklySummary, submitCheckIn } from '../src/workflows/performance.js';

const config = getConfig();
const isLive = config.adapterMode === 'live';

const bamboo: BambooHRAdapter = isLive
  ? new LiveBambooHRAdapter(config.bambooHrDomain!, config.bambooHrApiKey!)
  : new FixtureBambooHRAdapter();

const sheets: SheetsAdapter = isLive
  ? new LiveSheetsAdapter(
      config.googleSpreadsheetId!,
      config.googleSheetRange!,
      config.googleCredentialsPath!
    )
  : new FixtureSheetsAdapter();

async function main() {
  console.log(`Lua HR Junior ${isLive ? 'live' : 'fixture'} demo\n`);

  const fallbackEmployee = employees.find((employee) => employee.id === '5002')!;
  let employee = fallbackEmployee;

  if (isLive) {
    const liveEmployeeId = process.env.BAMBOOHR_TEST_EMPLOYEE_ID || '4';
    try {
      const liveEmployee = await bamboo.getEmployee(liveEmployeeId);
      if (liveEmployee) {
        employee = liveEmployee;
      }
    } catch {
      // fallback to fixture employee
    }
  }

  console.log('1. WhatsApp leave request in Arabic');
  console.log(`Employee: ${employee.nameAr} / ${employee.name}`);
  try {
    const preview = await previewLeave(
      employee,
      'annual',
      '2026-10-01',
      '2026-10-03',
      bamboo,
      'ar'
    );
    console.log(preview.message);
    const submitted = await submitLeave(
      employee,
      'annual',
      '2026-10-01',
      '2026-10-03',
      bamboo,
      'ar'
    );
    console.log(submitted.message);
    if (submitted.request) {
      const decision = await decideLeave(
        bamboo,
        submitted.request.id,
        'approved',
        'التغطية متوفرة',
        'ar'
      );
      console.log(decision.message);
    }
  } catch (err) {
    console.log(
      `(BambooHR live call for ${employee.id} skipped: ${err instanceof Error ? err.message : String(err)})`
    );
    const fixtureBamboo = new FixtureBambooHRAdapter();
    const preview = await previewLeave(
      fallbackEmployee,
      'annual',
      '2026-10-01',
      '2026-10-03',
      fixtureBamboo,
      'ar'
    );
    console.log(preview.message);
    const submitted = await submitLeave(
      fallbackEmployee,
      'annual',
      '2026-10-01',
      '2026-10-03',
      fixtureBamboo,
      'ar'
    );
    console.log(submitted.message);
    if (submitted.request) {
      const decision = await decideLeave(
        fixtureBamboo,
        submitted.request.id,
        'approved',
        'التغطية متوفرة',
        'ar'
      );
      console.log(decision.message);
    }
  }

  const fatima = employees.find((employee) => employee.id === '5003')!;
  console.log('\n2. Web daily check-in in English');
  const checkIn = await submitCheckIn(
    {
      timestamp: '2026-08-26T09:00:00.000Z',
      employeeId: fatima.id,
      employeeName: fatima.name,
      submittedByEmployeeId: '5001',
      country: fatima.country,
      channel: 'web',
      accomplishment: 'Completed the Q3 report.',
      blocker: 'Waiting for vendor pricing.',
      rating: 4,
      language: 'en',
    },
    sheets
  );
  console.log(checkIn.message);

  console.log('\n3. Gratuity');
  console.log(
    JSON.stringify(
      calculateGratuity({
        country: 'KSA',
        hireDate: '2020-01-01',
        terminationDate: '2026-08-26',
        monthlySalary: 15000,
        reason: 'employer_termination',
      }),
      null,
      2
    )
  );

  console.log('\n4. Iqama');
  console.log(JSON.stringify(checkIqama('2026-09-15', '2026-08-26'), null, 2));

  console.log('\n5. Policy search');
  console.log(JSON.stringify(searchHRKnowledge('annual leave', 'KSA'), null, 2));
  console.log(JSON.stringify(searchHRKnowledge('overtime pay regulations'), null, 2));

  console.log('\n6. Weekly summary');
  const team = employees.filter((employee) => employee.managerId === '5001');
  const summary = await getWeeklySummary(team, '2026-08-24', '2026-08-28', sheets);
  console.log(JSON.stringify(summary, null, 2));

  console.log('\nDemo complete');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
