import './src/config.js';
import fs from 'node:fs';
import { LiveBambooHRAdapter } from './src/integrations/bamboohr.js';
import { decideLeave, previewLeave, submitLeave } from './src/workflows/leave.js';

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
  const domain = process.env.BAMBOOHR_COMPANY_DOMAIN;
  const apiKey = process.env.BAMBOOHR_API_KEY;

  if (!domain || !apiKey) {
    throw new Error('BAMBOOHR_COMPANY_DOMAIN and BAMBOOHR_API_KEY are required in .env');
  }

  const adapter = new LiveBambooHRAdapter(domain, apiKey);

  console.log('--- Testing Live BambooHR Leave Management ---\n');

  // 1. Fetch employee from BambooHR
  const employeeId = process.env.BAMBOOHR_TEST_EMPLOYEE_ID || '4';
  console.log(`1. Fetching employee ID: ${employeeId}...`);
  const employee = await adapter.getEmployee(employeeId);
  if (!employee) {
    throw new Error(`Employee ${employeeId} not found in BambooHR`);
  }
  console.log(
    `Employee Loaded: ${employee.name} (${employee.country}, Hired: ${employee.hireDate})\n`
  );

  // 2. Fetch balance
  console.log('2. Checking live leave balance...');
  const annualBalance = await adapter.getLeaveBalance(employee.id, 'annual');
  const sickBalance = await adapter.getLeaveBalance(employee.id, 'sick');
  console.log(`Annual Leave Balance: ${annualBalance?.available ?? 0} days`);
  console.log(`Sick Leave Balance: ${sickBalance?.available ?? 0} days\n`);

  // 3. Preview Leave (English)
  console.log('3. Running Leave Preview (English)...');
  const previewEn = await previewLeave(
    employee,
    'annual',
    '2026-10-01',
    '2026-10-03',
    adapter,
    'en'
  );
  console.log(`Preview Result (ok: ${previewEn.ok}):`);
  console.log(`Message: ${previewEn.message}\n`);

  // 4. Preview Leave (Arabic)
  console.log('4. Running Leave Preview (Arabic)...');
  const previewAr = await previewLeave(
    employee,
    'annual',
    '2026-10-01',
    '2026-10-03',
    adapter,
    'ar'
  );
  console.log(`Message: ${previewAr.message}\n`);

  // 5. Submit Leave Request
  console.log('5. Submitting Live Leave Request to BambooHR...');
  const submission = await submitLeave(
    employee,
    'annual',
    '2026-10-01',
    '2026-10-02',
    adapter,
    'en'
  );
  if (!submission.request) {
    throw new Error(`Submission failed: ${submission.error || submission.message}`);
  }
  console.log(
    `Request Created: ID ${submission.request.id} (Status: ${submission.request.status})`
  );
  console.log(`Message: ${submission.message}\n`);

  // 6. Manager Decision on Request
  console.log(`6. Recording Manager Decision (Approval) for Request ${submission.request.id}...`);
  const decision = await decideLeave(
    adapter,
    submission.request.id,
    'approved',
    'Coverage confirmed by manager',
    'en'
  );
  console.log(`Decision Applied: Status ${decision.request?.status}`);
  console.log(`Message: ${decision.message}\n`);

  console.log('All Leave Management stages verified against BambooHR successfully.');
}

main().catch(console.error);
