import { useCallback, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertCircle, CheckCircle2, Circle, Columns3, GripVertical, Info, Loader, Plus } from 'lucide-react';
import { Button, Card, EmptyState } from '../components/ui/index.js';
import PageHeader from '../components/tasks/PageHeader.jsx';
import FilterBar, { EMPTY_FILTERS } from '../components/tasks/FilterBar.jsx';
import TaskCard from '../components/tasks/TaskCard.jsx';
import { KanbanSkeleton } from '../components/tasks/TaskSkeleton.jsx';
import { useTasks } from '../context/TaskContext.jsx';
import { useDebounced, useNow } from '../lib/hooks.js';
import { filterTasks, kanbanColumns } from '../lib/taskUtils.js';
import { ALL_NAV_ITEMS } from '../lib/nav.js';
import { cn } from '../lib/cn.js';

const ITEM = ALL_NAV_ITEMS.find((i) => i.to === '/kanban');
const COLUMNS = [
  { id: 'todo', label: 'To Do', icon: Circle, text: 'text-info', bar: 'bg-info' },
  { id: 'in_progress', label: 'In Progress', icon: Loader, text: 'text-warning', bar: 'bg-warning' },
  { id: 'done', label: 'Done', icon: CheckCircle2, text: 'text-success', bar: 'bg-success' },
];
const noop = () => {};

function findContainer(id, cols) {
  if (id in cols) return id;
  return Object.keys(cols).find((k) => cols[k].includes(id));
}

function SortableCard({ task, disabled, ...cardProps }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: String(task.id), disabled });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 };
  const handle = disabled ? null : (
    <button
      type="button" ref={setActivatorNodeRef} {...attributes} {...listeners}
      aria-label={`Drag "${task.title}"`}
      className="-ml-1 mt-0.5 flex h-6 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted transition-colors hover:text-primary active:cursor-grabbing"
    >
      <GripVertical className="h-4 w-4" />
    </button>
  );
  return (
    <div ref={setNodeRef} style={style}>
      <TaskCard task={task} variant="card" hideStatus handle={handle} {...cardProps} />
    </div>
  );
}

function Column({ col, ids, tasksById, onAdd, dragDisabled, cardProps }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  const Icon = col.icon;
  return (
    <section aria-label={col.label} className="flex flex-col rounded-2xl border border-line bg-surface-2/70 p-3">
      <div className="mb-3 flex items-center gap-2 px-1">
        <span className={cn('h-6 w-1.5 rounded-full', col.bar)} aria-hidden />
        <Icon aria-hidden className={cn('h-5 w-5', col.text)} />
        <h2 className="text-base font-extrabold text-ink">{col.label}</h2>
        <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs font-bold text-ink">{ids.length}</span>
        <button
          type="button" onClick={() => onAdd(col.id)} aria-label={`Add task to ${col.label}`}
          className="ml-auto flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-primary/10 hover:text-primary"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
      <SortableContext id={col.id} items={ids} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn('flex min-h-[9rem] flex-1 flex-col gap-3 rounded-xl p-1 transition-colors', isOver && 'bg-primary/10 ring-2 ring-primary/40')}
        >
          {ids.map((id) => tasksById.get(id) && (
            <SortableCard key={id} task={tasksById.get(id)} disabled={dragDisabled} {...cardProps} />
          ))}
          {ids.length === 0 && (
            <div className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-line p-6 text-center text-sm font-medium text-muted">
              {dragDisabled ? 'No tasks here' : 'Drop tasks here'}
            </div>
          )}
        </div>
      </SortableContext>
    </section>
  );
}

export default function Kanban() {
  const { search } = useOutletContext();
  const q = useDebounced(search, 250);
  const now = useNow();
  const { tasks, loading, error, reload, tz, categories, openCreate, openEdit, setStatus, trashTask, moveTask } = useTasks();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [dragCols, setDragCols] = useState(null); // live column layout while dragging (arrays of string ids)
  const [activeId, setActiveId] = useState(null);
  const colsRef = useRef(null);
  const originRef = useRef(null);

  const filtering = Object.values(filters).some(Boolean) || !!q.trim();
  const visible = useMemo(() => filterTasks(tasks, { ...filters, search: q }, tz), [tasks, filters, q, tz]);
  const tasksById = useMemo(() => new Map(visible.map((t) => [String(t.id), t])), [visible]);
  const baseCols = useMemo(() => {
    const k = kanbanColumns(visible);
    return Object.fromEntries(Object.entries(k).map(([s, list]) => [s, list.map((t) => String(t.id))]));
  }, [visible]);
  const cols = dragCols || baseCols;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const setLive = (next) => { colsRef.current = next; setDragCols(next); };

  const onDragStart = ({ active }) => {
    const id = String(active.id);
    const status = findContainer(id, baseCols);
    originRef.current = { status, index: baseCols[status].indexOf(id) };
    setActiveId(id);
    setLive(baseCols);
  };

  const onDragOver = ({ active, over }) => {
    const current = colsRef.current;
    if (!over || !current) return;
    const id = String(active.id); const overId = String(over.id);
    const from = findContainer(id, current); const to = findContainer(overId, current);
    if (!from || !to || from === to) return;
    const overItems = current[to];
    let index;
    if (overId in current) index = overItems.length; // hovering the column itself
    else {
      const overIndex = overItems.indexOf(overId);
      const below = active.rect.current.translated && active.rect.current.translated.top > over.rect.top + over.rect.height / 2;
      index = overIndex + (below ? 1 : 0);
    }
    setLive({
      ...current,
      [from]: current[from].filter((x) => x !== id),
      [to]: [...overItems.slice(0, index), id, ...overItems.slice(index)],
    });
  };

  const reset = () => { colsRef.current = null; originRef.current = null; setDragCols(null); setActiveId(null); };

  const onDragEnd = ({ active, over }) => {
    const origin = originRef.current; const current = colsRef.current;
    reset();
    if (!origin || !over || !current) return;
    const id = String(active.id); const overId = String(over.id);
    const to = findContainer(id, current);
    if (!to) return;
    let finalIds = current[to];
    if (overId !== id && finalIds.includes(overId)) {
      finalIds = arrayMove(finalIds, finalIds.indexOf(id), finalIds.indexOf(overId));
    }
    const index = finalIds.indexOf(id);
    if (to !== origin.status || index !== origin.index) moveTask(tasksById.get(id), to, index);
  };

  const onToggle = useCallback((t) => setStatus(t, t.status === 'done' ? 'todo' : 'done'), [setStatus]);
  const cardProps = { tz, now, onToggle, onEdit: openEdit, onStatus: setStatus, onDelete: trashTask };
  const activeTask = activeId ? tasksById.get(activeId) : null;
  const onNew = () => openCreate(null);
  const onAdd = (status) => openCreate({ status });

  let body;
  if (loading) body = <KanbanSkeleton />;
  else if (error) {
    body = <Card><EmptyState icon={AlertCircle} title="Could not load your board" description={error} action={<Button onClick={() => reload()}>Try again</Button>} /></Card>;
  } else if (!tasks.length) {
    body = (
      <Card><EmptyState icon={Columns3} title="Your board is empty"
        description="Create a task and drag it across To Do, In Progress and Done as you work."
        action={<Button onClick={onNew}><Plus className="h-4 w-4" /> Create your first task</Button>} /></Card>
    );
  } else {
    body = (
      <>
        {filtering && (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-info/40 bg-info/10 p-3.5 text-sm font-medium text-ink">
            <Info aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-info" />
            Dragging is paused while a search or filter is active, so card order is never saved from a partial view. Clear it to reorder.
          </div>
        )}
        <DndContext
          sensors={sensors} collisionDetection={closestCorners}
          onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd} onDragCancel={reset}
        >
          <div className="grid items-start gap-4 md:grid-cols-3">
            {COLUMNS.map((c) => (
              <Column key={c.id} col={c} ids={cols[c.id]} tasksById={tasksById} onAdd={onAdd} dragDisabled={filtering} cardProps={cardProps} />
            ))}
          </div>
          <DragOverlay>
            {activeTask ? (
              <TaskCard task={activeTask} tz={tz} now={now} variant="card" hideStatus onToggle={noop} onEdit={noop} onStatus={noop} onDelete={noop}
                className="rotate-1 cursor-grabbing border-primary shadow-pop" />
            ) : null}
          </DragOverlay>
        </DndContext>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader item={ITEM} onNew={onNew} />
      {!loading && !error && tasks.length > 0 && (
        <FilterBar filters={filters} onChange={setFilters} categories={categories} showDates={false} />
      )}
      {body}
    </div>
  );
}
