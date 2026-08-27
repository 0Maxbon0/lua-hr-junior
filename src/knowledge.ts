import type { Country, PolicyDocument } from './types.js';

const policies: PolicyDocument[] = [
  {
    id: 'KSA-LEAVE',
    country: 'KSA',
    title: 'Saudi annual leave',
    titleAr: 'الإجازة السنوية في السعودية',
    content:
      'Employees with less than 5 years of service receive 21 days of annual leave. After 5 years the entitlement is 30 days.',
    contentAr:
      'الموظف الذي تقل خدمته عن 5 سنوات يستحق 21 يوما إجازة سنوية. بعد 5 سنوات يصبح الاستحقاق 30 يوما.',
    topics: ['annual leave', 'اجازة سنوية', 'إجازة', 'leave'],
    source: 'Saudi Labor Law Article 109',
  },
  {
    id: 'UAE-LEAVE',
    country: 'UAE',
    title: 'UAE annual leave',
    titleAr: 'الإجازة السنوية في الإمارات',
    content: 'After one year of service, annual leave is 30 days.',
    contentAr: 'بعد سنة خدمة تصبح الإجازة السنوية 30 يوما.',
    topics: ['annual leave', 'اجازة سنوية', 'إجازة', 'leave'],
    source: 'UAE Decree-Law 33/2021',
  },
  {
    id: 'EGY-LEAVE',
    country: 'EGY',
    title: 'Egypt annual leave',
    titleAr: 'الإجازة السنوية في مصر',
    content:
      'Annual leave is 15 days in year one, 21 days after one year, and 30 days after 10 years.',
    contentAr: 'الإجازة السنوية 15 يوما في السنة الأولى و21 يوما بعد سنة و30 يوما بعد 10 سنوات.',
    topics: ['annual leave', 'اجازة سنوية', 'إجازة', 'leave'],
    source: 'Egypt Labor Law',
  },
  {
    id: 'JOR-LEAVE',
    country: 'JOR',
    title: 'Jordan annual leave',
    titleAr: 'الإجازة السنوية في الأردن',
    content: 'Annual leave is 14 days, and 21 days after 5 years of service.',
    contentAr: 'الإجازة السنوية 14 يوما وتصبح 21 يوما بعد 5 سنوات خدمة.',
    topics: ['annual leave', 'اجازة سنوية', 'إجازة', 'leave'],
    source: 'Jordan Labor Law',
  },
  {
    id: 'SOP-LEAVE',
    country: 'ALL',
    title: 'Leave request SOP',
    titleAr: 'إجراء طلب الإجازة',
    content:
      'Preview the balance, confirm with the employee, submit as requested, then wait for the manager decision.',
    contentAr: 'استعرض الرصيد ثم أكد مع الموظف ثم قدم الطلب بحالة requested وانتظر قرار المدير.',
    topics: ['sop', 'leave request', 'طلب إجازة'],
    source: 'Internal HR SOP',
  },
  {
    id: 'SOP-CHECKIN',
    country: 'ALL',
    title: 'Daily check-in SOP',
    titleAr: 'إجراء التسجيل اليومي',
    content: 'Team leads submit accomplishment, blocker, and a 1 to 5 rating for each team member.',
    contentAr: 'يسجل قائد الفريق الإنجاز والعائق وتقييما من 1 إلى 5 لكل عضو في الفريق.',
    topics: ['sop', 'check-in', 'performance', 'تقييم'],
    source: 'Internal HR SOP',
  },
];

export function searchHRKnowledge(
  query: string,
  country?: Country
): { found: boolean; results: PolicyDocument[]; escalation?: string } {
  const needle = query.toLowerCase();
  const results = policies.filter((policy) => {
    const countryOk = !country || policy.country === country || policy.country === 'ALL';
    if (!countryOk) return false;
    return (
      policy.topics.some((topic) => needle.includes(topic) || topic.includes(needle)) ||
      policy.title.toLowerCase().includes(needle) ||
      policy.content.toLowerCase().includes(needle) ||
      policy.titleAr.includes(query) ||
      policy.contentAr.includes(query)
    );
  });

  if (results.length === 0) {
    return {
      found: false,
      results: [],
      escalation: 'No matching policy or SOP found. Escalated to HR.',
    };
  }

  return { found: true, results };
}
