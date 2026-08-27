import { LuaAgent, LuaSkill } from 'lua-cli';
import { z } from 'zod';
import { getConfig } from './config.js';
import { teamMembersOf } from './fixtures.js';
import { FixtureBambooHRAdapter, LiveBambooHRAdapter } from './integrations/bamboohr.js';
import { FixtureSheetsAdapter, LiveSheetsAdapter } from './integrations/googleSheets.js';
import { searchHRKnowledge } from './knowledge.js';
import { calculateGratuity } from './skills/gratuity.js';
import { checkIqama } from './skills/iqama.js';
import type { BambooHRAdapter, Channel, Language, LeaveType, SheetsAdapter } from './types.js';
import { decideLeave, previewLeave, submitLeave } from './workflows/leave.js';
import {
  canSubmitFor,
  getWeeklySummary,
  submitCheckIn,
  validateCheckIn,
} from './workflows/performance.js';

function createAdapters(): { bamboo: BambooHRAdapter; sheets: SheetsAdapter } {
  const config = getConfig();
  if (config.adapterMode === 'live') {
    return {
      bamboo: new LiveBambooHRAdapter(config.bambooHrDomain!, config.bambooHrApiKey!),
      sheets: new LiveSheetsAdapter(
        config.googleSpreadsheetId!,
        config.googleSheetRange!,
        config.googleCredentialsPath!
      ),
    };
  }

  return {
    bamboo: new FixtureBambooHRAdapter(),
    sheets: new FixtureSheetsAdapter(),
  };
}

const { bamboo, sheets } = createAdapters();

const hrSkill = new LuaSkill({
  name: 'hr-management',
  description: 'Leave management, daily performance, gratuity, iqama, and HR policy search.',
  context: [
    'Bilingual HR assistant for Arabic and English.',
    'Never approve leave yourself. Preview first, submit only after the employee confirms, then wait for the manager.',
    'Daily check-ins are submitted by team leads for their direct reports.',
    'Use tools for leave, performance, gratuity, iqama, and policy answers. Do not invent numbers.',
  ].join('\n'),
  tools: [
    {
      name: 'leave_request',
      description:
        'Preview or submit a leave request. Preview first, then submit after confirmation.',
      inputSchema: z.object({
        action: z.enum(['preview', 'submit']),
        employeeId: z.string(),
        leaveType: z.enum(['annual', 'sick', 'emergency']),
        startDate: z.string(),
        endDate: z.string(),
        language: z.enum(['ar', 'en']).default('en'),
      }),
      execute: async (input: {
        action: 'preview' | 'submit';
        employeeId: string;
        leaveType: LeaveType;
        startDate: string;
        endDate: string;
        language: Language;
      }) => {
        const employee = await bamboo.getEmployee(input.employeeId);
        if (!employee) return { error: 'Employee not found' };
        if (input.action === 'preview') {
          return previewLeave(
            employee,
            input.leaveType,
            input.startDate,
            input.endDate,
            bamboo,
            input.language
          );
        }
        return submitLeave(
          employee,
          input.leaveType,
          input.startDate,
          input.endDate,
          bamboo,
          input.language
        );
      },
    },
    {
      name: 'leave_decision',
      description: 'Manager approves or rejects a submitted leave request.',
      inputSchema: z.object({
        requestId: z.string(),
        decision: z.enum(['approved', 'rejected']),
        reason: z.string().optional(),
        language: z.enum(['ar', 'en']).default('en'),
      }),
      execute: async (input: {
        requestId: string;
        decision: 'approved' | 'rejected';
        reason?: string;
        language: Language;
      }) => decideLeave(bamboo, input.requestId, input.decision, input.reason, input.language),
    },
    {
      name: 'daily_check_in',
      description: 'Team lead submits a daily check-in for one team member.',
      inputSchema: z.object({
        teamLeadId: z.string(),
        employeeId: z.string(),
        accomplishment: z.string(),
        blocker: z.string().default('None'),
        rating: z.number().int().min(1).max(5),
        channel: z.enum(['web', 'whatsapp']).default('web'),
        language: z.enum(['ar', 'en']).default('en'),
      }),
      execute: async (input: {
        teamLeadId: string;
        employeeId: string;
        accomplishment: string;
        blocker: string;
        rating: number;
        channel: Channel;
        language: Language;
      }) => {
        const validation = validateCheckIn(input);
        if (validation) return { error: validation };

        const teamLead = await bamboo.getEmployee(input.teamLeadId);
        const employee = await bamboo.getEmployee(input.employeeId);
        if (!teamLead || !employee) return { error: 'Employee not found' };
        if (!canSubmitFor(teamLead, employee)) {
          return { error: 'Only the team lead can submit a check-in for this employee.' };
        }

        return submitCheckIn(
          {
            timestamp: new Date().toISOString(),
            employeeId: employee.id,
            employeeName: employee.name,
            submittedByEmployeeId: teamLead.id,
            country: employee.country,
            channel: input.channel,
            accomplishment: input.accomplishment,
            blocker: input.blocker,
            rating: input.rating,
            language: input.language,
          },
          sheets
        );
      },
    },
    {
      name: 'weekly_summary',
      description: 'Factual weekly summary for a team lead and their direct reports.',
      inputSchema: z.object({
        teamLeadId: z.string(),
        weekStart: z.string(),
        weekEnd: z.string(),
      }),
      execute: async (input: { teamLeadId: string; weekStart: string; weekEnd: string }) => {
        const teamLead = await bamboo.getEmployee(input.teamLeadId);
        if (!teamLead) return { error: 'Team lead not found' };
        const teamMembers = teamMembersOf(input.teamLeadId);
        if (teamMembers.length === 0) return { error: 'No team members found for this team lead' };
        return getWeeklySummary(teamMembers, input.weekStart, input.weekEnd, sheets);
      },
    },
    {
      name: 'calculate_gratuity',
      description: 'Calculate end-of-service gratuity from country rules.',
      inputSchema: z.object({
        country: z.enum(['KSA', 'UAE', 'EGY', 'JOR']),
        hireDate: z.string(),
        terminationDate: z.string(),
        monthlySalary: z.number().positive(),
        reason: z.enum([
          'employer_termination',
          'resignation',
          'mutual_agreement',
          'contract_expiry',
        ]),
      }),
      execute: async (input: Parameters<typeof calculateGratuity>[0]) => calculateGratuity(input),
    },
    {
      name: 'check_iqama',
      description: 'Check iqama expiry status.',
      inputSchema: z.object({
        expiryDate: z.string(),
        referenceDate: z.string().optional(),
      }),
      execute: async (input: { expiryDate: string; referenceDate?: string }) =>
        checkIqama(input.expiryDate, input.referenceDate),
    },
    {
      name: 'search_hr_knowledge',
      description: 'Search mock HR policies and SOPs. Escalate when nothing matches.',
      inputSchema: z.object({
        query: z.string(),
        country: z.enum(['KSA', 'UAE', 'EGY', 'JOR']).optional(),
      }),
      execute: async (input: { query: string; country?: 'KSA' | 'UAE' | 'EGY' | 'JOR' }) =>
        searchHRKnowledge(input.query, input.country),
    },
  ],
});

const agent = new LuaAgent({
  name: 'lua-hr-junior',
  persona: [
    'Bilingual HR assistant for a company in Saudi Arabia, UAE, Egypt, and Jordan.',
    'Handle leave requests and daily performance. Use tools for numbers and policy answers.',
    'Reply in the employee language. Never auto-approve leave.',
  ].join('\n'),
  skills: [hrSkill],
});

export default agent;
export { agent, bamboo, hrSkill, sheets };
