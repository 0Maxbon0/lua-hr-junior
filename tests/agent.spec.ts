import { describe, expect, it } from 'vitest';
import { agent, hrSkill } from '../src/index.js';
import { searchHRKnowledge } from '../src/knowledge.js';

describe('HR knowledge search', () => {
  it('returns a cited KSA leave policy', () => {
    const result = searchHRKnowledge('annual leave', 'KSA');
    expect(result.found).toBe(true);
    expect(result.results.some((policy) => policy.country === 'KSA')).toBe(true);
  });

  it('matches Arabic queries', () => {
    const result = searchHRKnowledge('إجازة');
    expect(result.found).toBe(true);
    expect(result.results.length).toBeGreaterThan(0);
  });

  it('escalates when no SOP or policy matches', () => {
    const result = searchHRKnowledge('overtime pay regulations');
    expect(result.found).toBe(false);
    expect(result.escalation).toContain('Escalated to HR');
  });

  it('finds the check-in SOP', () => {
    const result = searchHRKnowledge('sop check-in');
    expect(result.found).toBe(true);
    expect(result.results.some((policy) => policy.id === 'SOP-CHECKIN')).toBe(true);
  });
});

describe('agent tools', () => {
  it('registers the HeyLua agent', () => {
    expect(agent.getName()).toBe('lua-hr-junior');
  });

  it('runs leave preview through the registered skill', async () => {
    const result = await hrSkill.run({
      tool: 'leave_request',
      action: 'preview',
      employeeId: '5002',
      leaveType: 'annual',
      startDate: '2026-09-01',
      endDate: '2026-09-05',
      language: 'ar',
    });
    expect(result.ok).toBe(true);
  });

  it('rejects a check-in from someone who is not the team lead', async () => {
    const result = await hrSkill.run({
      tool: 'daily_check_in',
      teamLeadId: '5003',
      employeeId: '5002',
      accomplishment: 'Tried to submit for another team',
      blocker: 'None',
      rating: 3,
    });
    expect(result.error).toContain('team lead');
  });
});
