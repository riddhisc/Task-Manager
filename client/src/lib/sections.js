import { Briefcase, Home, Wallet } from 'lucide-react';

// Tasks are organised into three simple sections. The section is stored in the task's `category` field as
// "Work", "Finance" or "Personal". Anything else (older free-text categories such as "Health" or an empty one)
// is treated as Personal, so nothing is ever lost or hidden.
export const SECTIONS = [
  { id: 'work', label: 'Work', icon: Briefcase, dot: 'bg-violet-500', hint: 'Job, meetings, projects' },
  { id: 'finance', label: 'Finance', icon: Wallet, dot: 'bg-emerald-500', hint: 'Bills, payments, savings' },
  { id: 'personal', label: 'Personal', icon: Home, dot: 'bg-amber-500', hint: 'Day-to-day life' },
];
export const SECTION_BY_ID = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));
export const SECTION_IDS = SECTIONS.map((s) => s.id);

// Words people type (quick add "#bills") that mean a section. Keep in step with server/src/routes/stats.js.
const WORK_WORDS = ['work', 'office', 'job'];
const FINANCE_WORDS = ['finance', 'money', 'bills', 'budget'];

export function sectionIdOfText(text) {
  const c = String(text || '').trim().toLowerCase();
  if (WORK_WORDS.includes(c)) return 'work';
  if (FINANCE_WORDS.includes(c)) return 'finance';
  return 'personal';
}
export const sectionOf = (task) => sectionIdOfText(task?.category);
export const sectionLabel = (id) => SECTION_BY_ID[id]?.label || 'Personal';
