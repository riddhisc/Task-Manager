// When a task is edited, which "already sent" markers must be cleared so the new times are honoured?
//  - reminder_at changed  -> the reminder can fire again
//  - due_at changed       -> the overdue alert can fire again
// (Changing only the due time does NOT re-send a reminder that already went out.)
export function rearmFields(task, changes) {
  const extra = {};
  if ('reminder_at' in changes && changes.reminder_at !== task.reminder_at) {
    extra.reminder_sent = 0;
    extra.reminder_attempts = 0;
    extra.reminder_sent_at = null;
  }
  if ('due_at' in changes && changes.due_at !== task.due_at) {
    extra.overdue_sent = 0;
    extra.overdue_attempts = 0;
  }
  return extra;
}
