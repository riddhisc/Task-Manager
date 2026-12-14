import { useState } from 'react';
import { Button, Input, Modal, Select, Textarea } from '../ui/index.js';
import { addMinutesISO, fromInputValue, toInputValue } from '../../lib/time.js';
import { PRIORITY_OPTIONS, REMINDER_PRESETS, REPEAT_OPTIONS, STATUS_OPTIONS } from '../../lib/taskUtils.js';
import { cn } from '../../lib/cn.js';
import { SECTIONS, sectionIdOfText, sectionLabel, sectionOf } from '../../lib/sections.js';

function initialValues(task, defaults, tz, defaultSection) {
  const s = task || defaults || {};
  return {
    title: s.title || '',
    description: s.description || '',
    status: s.status || 'todo',
    priority: s.priority || 'medium',
    section: task ? sectionOf(task) : defaults?.category ? sectionIdOfText(defaults.category) : defaultSection,
    due: toInputValue(s.due_at, tz),
    reminder: toInputValue(s.reminder_at, tz),
    repeat: s.repeat || 'none',
  };
}

function detectPreset(task, tz) {
  if (!task?.due_at || !task?.reminder_at) return null;
  const minutes = Math.round((new Date(task.due_at) - new Date(task.reminder_at)) / 60000);
  return REMINDER_PRESETS.find((p) => p.minutes === minutes)?.id || null;
}

const sameInstant = (a, b) => (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);

export default function TaskForm({ open, task, defaults, defaultSection = 'personal', tz, saving, onSave, onClose }) {
  const editing = !!task;
  const [v, setV] = useState(() => initialValues(task, defaults, tz, defaultSection));
  const [preset, setPreset] = useState(() => detectPreset(task, tz));
  const [errors, setErrors] = useState({});

  const set = (k) => (e) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const presetValue = (p, due) => {
    const dueIso = fromInputValue(due, tz);
    return dueIso ? toInputValue(addMinutesISO(dueIso, -p.minutes), tz) : '';
  };

  const onDue = (e) => {
    const due = e.target.value;
    const p = REMINDER_PRESETS.find((x) => x.id === preset);
    setV((x) => ({ ...x, due, reminder: p ? presetValue(p, due) : x.reminder }));
    setErrors((er) => ({ ...er, due: undefined, reminder: undefined }));
  };

  const onReminder = (e) => {
    setPreset(null);
    setV((x) => ({ ...x, reminder: e.target.value }));
    setErrors((er) => ({ ...er, reminder: undefined }));
  };

  const choosePreset = (p) => {
    if (!v.due) return;
    setPreset(p.id);
    setV((x) => ({ ...x, reminder: presetValue(p, x.due) }));
    setErrors((er) => ({ ...er, reminder: undefined }));
  };

  const clearReminder = () => { setPreset(null); setV((x) => ({ ...x, reminder: '' })); };

  const validate = () => {
    const er = {};
    if (!v.title.trim()) er.title = 'Give your task a title';
    else if (v.title.trim().length > 200) er.title = 'Title must be 200 characters or fewer';
    if (v.description.length > 2000) er.description = 'Description must be 2000 characters or fewer';
    if (v.repeat !== 'none' && !v.due) er.due = 'Repeating tasks need a due date';
    const dueIso = fromInputValue(v.due, tz);
    const remIso = fromInputValue(v.reminder, tz);
    if (dueIso && remIso && new Date(remIso) > new Date(dueIso)) er.reminder = 'The reminder must be at or before the due time';
    setErrors(er);
    return { ok: Object.keys(er).length === 0, dueIso, remIso };
  };

  const submit = (e) => {
    e.preventDefault();
    if (saving) return;
    const { ok, dueIso, remIso } = validate();
    if (!ok) return;
    const full = {
      title: v.title.trim(),
      description: v.description.trim() || null,
      status: v.status,
      priority: v.priority,
      category: sectionLabel(v.section),
      due_at: dueIso,
      reminder_at: remIso,
      repeat: v.repeat,
    };
    if (!editing) return onSave(full);

    // Only send what changed. (The server re-arms a task's reminder whenever due/reminder are sent.)
    const diff = {};
    for (const k of ['title', 'status', 'priority', 'repeat']) {
      if (full[k] !== task[k]) diff[k] = full[k];
    }
    if ((full.description || null) !== (task.description || null)) diff.description = full.description;
    // keep an older free-text category (e.g. "Health") untouched unless the section is actually changed
    if (v.section !== sectionOf(task)) diff.category = full.category;
    if (!sameInstant(full.due_at, task.due_at)) diff.due_at = full.due_at;
    if (!sameInstant(full.reminder_at, task.reminder_at)) diff.reminder_at = full.reminder_at;
    if (!Object.keys(diff).length) return onClose();
    return onSave(diff);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? 'Edit task' : 'New task'}
      description={editing ? 'Update the details below.' : 'Add the details now, or just a title and fill in the rest later.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="task-form" loading={saving}>{editing ? 'Save changes' : 'Create task'}</Button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} noValidate className="space-y-5">
        <Input label="Title" placeholder="What needs to be done?" value={v.title} onChange={set('title')} error={errors.title} autoFocus maxLength={220} />
        <Textarea label="Description" placeholder="Add notes or details (optional)" value={v.description} onChange={set('description')} error={errors.description} />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Status" value={v.status} onChange={set('status')} options={STATUS_OPTIONS} />
          <Select label="Priority" value={v.priority} onChange={set('priority')} options={PRIORITY_OPTIONS} />
        </div>

        <div>
          <span id="section-label" className="mb-1.5 block text-sm font-semibold text-ink">Section</span>
          <div role="radiogroup" aria-labelledby="section-label" className="grid grid-cols-3 gap-2">
            {SECTIONS.map(({ id, label, icon: Icon, dot }) => {
              const on = v.section === id;
              return (
                <button
                  key={id} type="button" role="radio" aria-checked={on} onClick={() => setV((x) => ({ ...x, section: id }))}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all',
                    on ? 'border-ink bg-ink text-app' : 'border-line bg-surface text-ink hover:border-primary',
                  )}
                >
                  <span aria-hidden className={cn('h-2 w-2 rounded-full', dot)} />
                  <Icon aria-hidden className="hidden h-4 w-4 sm:block" /> {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Due date and time" type="datetime-local" value={v.due} onChange={onDue} error={errors.due} />
          <Select label="Repeat" value={v.repeat} onChange={set('repeat')} options={REPEAT_OPTIONS} />
        </div>

        <div>
          <Input label="Reminder" type="datetime-local" value={v.reminder} onChange={onReminder} error={errors.reminder} />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {REMINDER_PRESETS.map((p) => (
              <button
                key={p.id} type="button" disabled={!v.due} onClick={() => choosePreset(p)} aria-pressed={preset === p.id}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50',
                  preset === p.id ? 'border-transparent bg-brand text-white shadow-glow' : 'border-line bg-surface text-ink hover:border-primary hover:text-primary',
                )}
              >
                {p.label}
              </button>
            ))}
            {v.reminder && (
              <button type="button" onClick={clearReminder} className="px-2 text-xs font-semibold text-danger hover:underline">Clear</button>
            )}
          </div>
          {!v.due && <p className="mt-1.5 text-xs text-muted">Set a due date to use the quick reminder options.</p>}
        </div>
      </form>
    </Modal>
  );
}
