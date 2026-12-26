import React, { useEffect, useState } from 'react';
import { BellRing, Calendar, Check, CheckCircle2, Circle, Edit3, Plus, StickyNote, Trash2, X } from 'lucide-react';
import { apiFetch } from '../api';
import { ConfirmDialog } from './MindoraDialog';
import { MindoraSelect, SearchInput } from './ui';

export interface UserTodo {
  id: string;
  title: string;
  notes: string;
  due_at: string | null;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  reminded: boolean;
  created_at: string;
  updated_at: string;
}

interface TodoSchedulePanelProps {
  onNotify: (title: string, subtitle?: string, kind?: 'success' | 'info' | 'warning' | 'error') => void;
  onSendToBoard?: (todo: UserTodo) => void;
}

export const TodoSchedulePanel: React.FC<TodoSchedulePanelProps> = ({ onNotify, onSendToBoard }) => {
  const [todos, setTodos] = useState<UserTodo[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueLocal, setDueLocal] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [filter, setFilter] = useState<'all' | 'upcoming' | 'completed'>('all');
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const saveInlineEdit = async (todo: UserTodo) => {
    const trimmed = editingTitle.trim();
    if (!trimmed || trimmed === todo.title) {
      setEditingTaskId(null);
      return;
    }
    setTodos((prev) => {
      const next = prev.map((x) => (x.id === todo.id ? { ...x, title: trimmed } : x));
      localStorage.setItem('mindora_todos_cache', JSON.stringify(next));
      return next;
    });
    setEditingTaskId(null);
    if (!todo.id.startsWith('local-')) {
      await apiFetch(`/api/todos/${todo.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: trimmed }),
      }).catch(() => {});
    }
    onNotify('Task updated', 'Your changes were saved.', 'success');
  };

  useEffect(() => {
    apiFetch<{ todos: UserTodo[] }>('/api/todos')
      .then((res) => {
        setTodos(res.todos);
        localStorage.setItem('mindora_todos_cache', JSON.stringify(res.todos));
      })
      .catch(() => {
        try {
          const cached = JSON.parse(localStorage.getItem('mindora_todos_cache') || '[]') as UserTodo[];
          setTodos(cached);
        } catch {
          setTodos([]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // Poll every 15s for due reminders
  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      for (const t of todos) {
        if (!t.completed && !t.reminded && t.due_at && new Date(t.due_at).getTime() <= now) {
          onNotify(`Reminder: ${t.title}`, t.notes || 'Scheduled task is due now.', 'warning');
          setTodos((prev) => prev.map((x) => (x.id === t.id ? { ...x, reminded: true } : x)));
          void apiFetch(`/api/todos/${t.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ reminded: true }),
          }).catch(() => {});
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 15_000);
    return () => clearInterval(timer);
  }, [todos, onNotify]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const dueAt = dueLocal ? new Date(dueLocal).toISOString() : null;
      const res = await apiFetch<{ todo: UserTodo }>('/api/todos', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          notes: notes.trim(),
          dueAt,
          priority,
        }),
      });
      setTodos((prev) => [res.todo, ...prev]);
      setTitle('');
      setNotes('');
      setDueLocal('');
      setPriority('medium');
      onNotify('Task saved', dueAt ? 'Scheduled reminder is active.' : 'Added to your personal list.', 'success');
    } catch {
      const localTodo: UserTodo = {
        id: `local-${Date.now()}`,
        title: title.trim(),
        notes: notes.trim(),
        due_at: dueLocal ? new Date(dueLocal).toISOString() : null,
        priority,
        completed: false,
        reminded: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      setTodos((prev) => {
        const next = [localTodo, ...prev];
        localStorage.setItem('mindora_todos_cache', JSON.stringify(next));
        return next;
      });
      setTitle('');
      setNotes('');
      setDueLocal('');
      setPriority('medium');
      onNotify('Saved locally (Offline)', 'Task cached in your browser.', 'info');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleComplete = async (todo: UserTodo) => {
    const nextCompleted = !todo.completed;
    setTodos((prev) => prev.map((t) => (t.id === todo.id ? { ...t, completed: nextCompleted } : t)));
    try {
      await apiFetch(`/api/todos/${todo.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: nextCompleted }),
      });
    } catch {
      setTodos((prev) => prev.map((t) => (t.id === todo.id ? { ...t, completed: todo.completed } : t)));
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await apiFetch(`/api/todos/${deleteId}`, { method: 'DELETE' });
    setTodos((prev) => prev.filter((t) => t.id !== deleteId));
    setDeleteId(null);
    onNotify('Task deleted', 'Removed from your personal schedule.', 'success');
  };

  const filtered = todos.filter((t) => {
    if (filter === 'upcoming' && t.completed) return false;
    if (filter === 'completed' && !t.completed) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q);
    }
    return true;
  });

  const priorityBadge: Record<UserTodo['priority'], string> = {
    high: 'bg-rose-500/15 text-rose-700',
    medium: 'bg-amber-500/15 text-amber-800',
    low: 'bg-[#249B70]/15 text-[#249B70]',
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl text-[#17182D]">Personal To-Do, Schedule &amp; Notes</h1>
          <p className="text-xs text-[#777A91]">
            Private reminders, research follow-ups, and personal workshop notes synced to your account.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search tasks or notes..."
            ariaLabel="Search personal tasks"
            className="w-full sm:w-52"
          />
          <div className="flex rounded-xl border border-[#E5E7F2] bg-white p-1 text-xs">
            {(['all', 'upcoming', 'completed'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg px-2.5 py-1 capitalize font-medium transition ${
                  filter === f ? 'bg-[#17182D] text-white' : 'text-[#777A91] hover:bg-[#E8E9FF]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Progress Bar & Clear Completed */}
      {todos.length > 0 && (
        <div className="mindora-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-4 py-3">
          <div className="flex-1 min-w-[200px]">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#777A91]">
              <span>
                {todos.filter((t) => t.completed).length} of {todos.length} completed
              </span>
              <span className="text-[#5146C8]">
                {Math.round((todos.filter((t) => t.completed).length / todos.length) * 100)}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E7F2]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5146C8] to-[#249B70] transition-all duration-300"
                style={{
                  width: `${Math.round((todos.filter((t) => t.completed).length / todos.length) * 100)}%`,
                }}
              />
            </div>
          </div>
          {todos.some((t) => t.completed) && (
            <button
              type="button"
              onClick={async () => {
                const doneIds = todos.filter((t) => t.completed).map((t) => t.id);
                setTodos((prev) => {
                  const next = prev.filter((t) => !t.completed);
                  localStorage.setItem('mindora_todos_cache', JSON.stringify(next));
                  return next;
                });
                await Promise.all(
                  doneIds
                    .filter((id) => !id.startsWith('local-'))
                    .map((id) => apiFetch(`/api/todos/${id}`, { method: 'DELETE' }).catch(() => {}))
                );
                onNotify('Cleared completed tasks', `${doneIds.length} completed item(s) removed.`, 'info');
              }}
              className="rounded-[10px] border border-[#E5E7F2] px-3 py-1.5 text-[11px] font-semibold text-[#777A91] transition hover:bg-[#E8E9FF] hover:text-[#17182D]"
            >
              Clear completed
            </button>
          )}
        </div>
      )}

      {/* Add Task & Note Form */}
      <form onSubmit={handleCreate} className="mindora-card rounded-2xl p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-semibold text-[#777A91]">Task or Reminder Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Run Tree Test with 5 participants"
              className="mt-1 h-9 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 text-xs outline-none transition focus:border-[#5146C8] focus:bg-white"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold text-[#777A91]">Schedule Reminder</label>
            <input
              type="datetime-local"
              value={dueLocal}
              onChange={(e) => setDueLocal(e.target.value)}
              className="mt-1 h-9 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 text-xs outline-none transition focus:border-[#5146C8] focus:bg-white"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold text-[#777A91] mb-1">Priority</label>
            <MindoraSelect
              ariaLabel="Task priority"
              value={priority}
              onChange={(v) => setPriority(v as 'low' | 'medium' | 'high')}
              options={[
                { value: 'low', label: 'Low' },
                { value: 'medium', label: 'Medium' },
                { value: 'high', label: 'High' },
              ]}
            />
          </div>
          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="mindora-btn-primary inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {submitting ? 'Saving...' : 'Add Task'}
            </button>
          </div>
          <div className="md:col-span-12">
            <label className="block text-[11px] font-semibold text-[#777A91]">Personal Note (optional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write private meeting notes, action items, or research observations..."
              className="mt-1 w-full rounded-xl border border-[#E5E7F2] bg-[#F4F5FF] px-3 py-2 text-xs outline-none transition focus:border-[#5146C8] focus:bg-white"
            />
          </div>
        </div>
      </form>

      {/* Task List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl border border-[#E5E7F2] bg-white/60" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E7F2] bg-white/60 p-10 text-center">
          <StickyNote className="mx-auto h-7 w-7 text-[#777A91]" />
          <p className="mt-2 text-sm font-semibold text-[#17182D]">
            {search.trim() ? 'No matching tasks found' : 'No personal tasks or notes yet'}
          </p>
          <p className="mt-1 text-xs text-[#777A91]">
            {search.trim()
              ? 'Try another keyword or clear your search filter.'
              : 'Add a scheduled reminder or private note above to stay organized.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((t) => (
            <div
              key={t.id}
              className={`mindora-card flex items-start justify-between gap-3 rounded-2xl p-4 ${
                t.completed ? 'opacity-70' : ''
              }`}
            >
              <button
                onClick={() => void toggleComplete(t)}
                aria-label={t.completed ? 'Mark as incomplete' : 'Mark as complete'}
                className="mt-0.5 shrink-0 text-[#5146C8] transition hover:scale-110"
              >
                {t.completed ? <CheckCircle2 className="h-5 w-5 text-[#249B70]" /> : <Circle className="h-5 w-5" />}
              </button>
              <div className="min-w-0 flex-1">
                {editingTaskId === t.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void saveInlineEdit(t);
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      autoFocus
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setEditingTaskId(null);
                      }}
                      className="h-8 flex-1 rounded-lg border border-[#5146C8] bg-white px-2.5 text-xs outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save task"
                      className="rounded-lg bg-[#5146C8] p-1.5 text-white hover:bg-[#4439B0]"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel edit"
                      onClick={() => setEditingTaskId(null)}
                      className="rounded-lg p-1.5 text-[#777A91] hover:bg-[#E8E9FF]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-sm font-semibold text-[#17182D] ${t.completed ? 'line-through' : ''}`}>
                      {t.title}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${priorityBadge[t.priority]}`}>
                      {t.priority}
                    </span>
                  </div>
                )}
                {t.notes && <p className="mt-1 text-xs leading-relaxed text-[#777A91]">{t.notes}</p>}
                {t.due_at && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#F4F5FF] px-2 py-1 text-[11px] font-medium text-[#777A91]">
                    {t.reminded ? <BellRing className="h-3 w-3 text-[#5146C8]" /> : <Calendar className="h-3 w-3" />}
                    <span>{new Date(t.due_at).toLocaleString()}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1">
                {onSendToBoard && (
                  <button
                    type="button"
                    onClick={() => onSendToBoard(t)}
                    aria-label="Send to Board as Sticky Note"
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#5146C8] transition hover:bg-[#E8E9FF]"
                  >
                    + Board
                  </button>
                )}
                {!t.completed && editingTaskId !== t.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTaskId(t.id);
                      setEditingTitle(t.title);
                    }}
                    aria-label="Edit task"
                    className="rounded-lg p-1.5 text-[#777A91] transition hover:bg-[#E8E9FF] hover:text-[#17182D]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  onClick={() => setDeleteId(t.id)}
                  aria-label="Delete task"
                  className="rounded-lg p-1.5 text-[#777A91] transition hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this task?"
        description="This personal task and note will be permanently removed."
        confirmLabel="Delete task"
        variant="danger"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
};
