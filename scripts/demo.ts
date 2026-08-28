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
  console.log('======================================================================');
  console.log(`  Lua HR Junior Audit & Simulation (${isLive ? 'LIVE' : 'FIXTURE'} Mode)`);
  console.log('======================================================================\n');

  // -------------------------------------------------------------
  // 1. WhatsApp Leave Request in Arabic
  // -------------------------------------------------------------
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

  console.log('----------------------------------------------------------------------');
  console.log('1. WhatsApp Leave Request in Arabic');
  console.log(
    `   Employee: ${employee.nameAr && employee.nameAr !== employee.name ? `${employee.nameAr} / ${employee.name}` : employee.name} (ID: ${employee.id})`
  );
  console.log('----------------------------------------------------------------------');

  try {
    console.log('   [1.1 Preview Request]');
    const preview = await previewLeave(
      employee,
      'annual',
      '2026-10-01',
      '2026-10-03',
      bamboo,
      'ar'
    );
    console.log(`   ${preview.message}\n`);

    console.log('   [1.2 Submission to BambooHR]');
    const submitted = await submitLeave(
      employee,
      'annual',
      '2026-10-01',
      '2026-10-03',
      bamboo,
      'ar'
    );
    console.log(`   ${submitted.message}\n`);

    if (submitted.request) {
      console.log('   [1.3 Manager Approval Decision]');
      const decision = await decideLeave(
        bamboo,
        submitted.request.id,
        'approved',
        'التغطية متوفرة',
        'ar'
      );
      console.log(`   ${decision.message}\n`);
    }
  } catch (err) {
    console.log(
      `   (BambooHR live call for ${employee.id} failed: ${err instanceof Error ? err.message : String(err)}; falling back to fixture)\n`
    );
    const fixtureBamboo = new FixtureBambooHRAdapter();
    console.log('   [1.1 Preview Request]');
    const preview = await previewLeave(
      fallbackEmployee,
      'annual',
      '2026-10-01',
      '2026-10-03',
      fixtureBamboo,
      'ar'
    );
    console.log(`   ${preview.message}\n`);

    console.log('   [1.2 Submission to BambooHR]');
    const submitted = await submitLeave(
      fallbackEmployee,
      'annual',
      '2026-10-01',
      '2026-10-03',
      fixtureBamboo,
      'ar'
    );
    console.log(`   ${submitted.message}\n`);

    if (submitted.request) {
      console.log('   [1.3 Manager Approval Decision]');
      const decision = await decideLeave(
        fixtureBamboo,
        submitted.request.id,
        'approved',
        'التغطية متوفرة',
        'ar'
      );
      console.log(`   ${decision.message}\n`);
    }
  }

  // -------------------------------------------------------------
  // 2. Web Daily Check-in in English
  // -------------------------------------------------------------
  const fatima = employees.find((employee) => employee.id === '5003')!;
  const checkInPayload = {
    timestamp: '2026-08-26T09:00:00.000Z',
    employeeId: fatima.id,
    employeeName: fatima.name,
    submittedByEmployeeId: '5001',
    country: fatima.country,
    channel: 'web' as const,
    accomplishment: 'Completed the Q3 report.',
    blocker: 'Waiting for vendor pricing.',
    rating: 4,
    language: 'en' as const,
  };

  console.log('----------------------------------------------------------------------');
  console.log('2. Web Daily Check-in in English');
  console.log('----------------------------------------------------------------------');
  console.log('   [2.1 Submitted Payload Summary]');
  console.log(
    `   • Employee:       ${checkInPayload.employeeName} (ID: ${checkInPayload.employeeId}, Country: ${checkInPayload.country})`
  );
  console.log(`   • Accomplishment: ${checkInPayload.accomplishment}`);
  console.log(`   • Blocker:        ${checkInPayload.blocker}`);
  console.log(`   • Rating:         ${checkInPayload.rating}/5\n`);

  const checkIn = await submitCheckIn(checkInPayload, sheets);
  console.log('   [2.2 Confirmation Message]');
  console.log(
    `   ${checkIn.message}${checkIn.rowNumber ? ` (Appended to Sheet Row: ${checkIn.rowNumber})` : ''}\n`
  );

  // -------------------------------------------------------------
  // 3. Gratuity Calculation
  // -------------------------------------------------------------
  console.log('----------------------------------------------------------------------');
  console.log('3. End-of-Service Gratuity Calculation');
  console.log('----------------------------------------------------------------------');
  console.log('   [3.1 KSA Employer Termination (6.65 Years Service, 15,000 SAR/month)]');
  const gratuityResult = calculateGratuity({
    country: 'KSA',
    hireDate: '2020-01-01',
    terminationDate: '2026-08-26',
    monthlySalary: 15000,
    reason: 'employer_termination',
  });
  console.log(JSON.stringify(gratuityResult, null, 2) + '\n');

  // -------------------------------------------------------------
  // 4. Iqama Expiration Check
  // -------------------------------------------------------------
  console.log('----------------------------------------------------------------------');
  console.log('4. Iqama Status & Expiration Check');
  console.log('----------------------------------------------------------------------');
  console.log('   [4.1 Expiry Warning Verification (20 Days Remaining - Critical)]');
  const iqamaResult = checkIqama('2026-09-15', '2026-08-26');
  console.log(JSON.stringify(iqamaResult, null, 2) + '\n');

  // -------------------------------------------------------------
  // 5. HR Policy Search
  // -------------------------------------------------------------
  console.log('----------------------------------------------------------------------');
  console.log('5. HR Policy & Knowledge Base Search');
  console.log('----------------------------------------------------------------------');
  console.log('   [5.1 Known Policy Search (KSA Leave)]');
  const knownPolicy = searchHRKnowledge('annual leave', 'KSA');
  console.log(JSON.stringify(knownPolicy, null, 2) + '\n');

  console.log('   [5.2 Unknown Policy (Escalation to HR)]');
  const unknownPolicy = searchHRKnowledge('overtime pay regulations');
  console.log(JSON.stringify(unknownPolicy, null, 2) + '\n');

  // -------------------------------------------------------------
  // 6. Weekly Team Performance Summary (Conversational Tool)
  // -------------------------------------------------------------
  console.log(`-------------------------------------------------------`);
  console.log(`6. Weekly Team Performance Summary (HeyLua Tool)`);
  console.log(`   User Prompt: "How did Khaled's team perform this week?"`);
  console.log(`   Agent Action: Invokes 'weekly_summary' for Manager 5001`);
  console.log(`   Date Range: 2026-08-24 to 2026-08-28`);
  console.log(`-------------------------------------------------------`);
  const team = employees.filter((employee) => employee.managerId === '5001');
  const summary = await getWeeklySummary(team, '2026-08-24', '2026-08-28', sheets);
  console.log(`  🤖 Agent Weekly Performance Report:`);
  console.log(JSON.stringify(summary, null, 2) + '\n');

  console.log(`=======================================================`);
  console.log(`  Demo Walkthrough Completed Successfully`);
  console.log(`=======================================================`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
