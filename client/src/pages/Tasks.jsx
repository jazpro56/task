import { useEffect, useState } from 'react';
import { getTasks, createTask, updateTask, deleteTask } from '../services/api';
import { format } from 'date-fns';
import { Plus, Trash2, Check, Clock } from 'lucide-react';

const CATEGORIES = [
  { value: 'jogging', label: 'Jogging', color: 'bg-green-100 text-green-800' },
  { value: 'tiktok', label: 'TikTok', color: 'bg-pink-100 text-pink-800' },
  { value: 'forex', label: 'Forex', color: 'bg-blue-100 text-blue-800' },
  { value: 'academic', label: 'Academic', color: 'bg-purple-100 text-purple-800' },
  { value: 'diary', label: 'Diary', color: 'bg-amber-100 text-amber-800' },
  { value: 'other', label: 'Other', color: 'bg-slate-100 text-slate-800' },
];

const emptyForm = {
  title: '',
  description: '',
  category: 'jogging',
  scheduledStart: '',
  durationMinutes: 30,
  priority: 'medium',
  status: 'pending',
};

export default function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getTasks(filter ? { category: filter } : {})
      .then((res) => setTasks(res.data.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    window.addEventListener('dashboard:refresh', load);
    return () => window.removeEventListener('dashboard:refresh', load);
  }, [filter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        scheduledStart: form.scheduledStart ? new Date(form.scheduledStart).toISOString() : null,
        durationMinutes: Number(form.durationMinutes) || 30,
      };
      await createTask(payload);
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create task');
    }
  };

  const toggleComplete = async (task) => {
    const newStatus = task.status === 'completed' ? 'pending' : 'completed';
    await updateTask(task._id, { status: newStatus });
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this task?')) return;
    await deleteTask(id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Tasks & Schedule</h2>
          <p className="text-slate-500">Jogging, TikTok, Forex sessions and more</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} /> New Task
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setFilter('')}
          className={`rounded-full px-3 py-1 text-sm font-medium ${
            !filter ? 'bg-primary-600 text-white' : 'bg-slate-200 text-slate-700'
          }`}
        >
          All
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.value}
            onClick={() => setFilter(c.value)}
            className={`rounded-full px-3 py-1 text-sm font-medium ${
              filter === c.value ? 'bg-primary-600 text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="card space-y-4">
          <h3 className="font-semibold">Create Task</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Title</label>
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Start (date & time)</label>
              <input
                type="datetime-local"
                className="input"
                value={form.scheduledStart}
                onChange={(e) => setForm({ ...form, scheduledStart: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Duration (minutes)</label>
              <input
                type="number"
                className="input"
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                min={5}
              />
            </div>
            <div>
              <label className="label">Priority</label>
              <select
                className="input"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary">
              Save Task
            </button>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="card text-center text-slate-400">No tasks yet. Create one!</div>
      ) : (
        <div className="space-y-3">
          {tasks.map((t) => {
            const cat = CATEGORIES.find((c) => c.value === t.category) || CATEGORIES[5];
            return (
              <div
                key={t._id}
                className={`card flex flex-wrap items-center gap-4 ${
                  t.status === 'completed' ? 'opacity-60' : ''
                }`}
              >
                <button
                  onClick={() => toggleComplete(t)}
                  className={`rounded-full p-1.5 ${
                    t.status === 'completed'
                      ? 'bg-green-100 text-green-600'
                      : 'bg-slate-100 text-slate-400 hover:bg-green-50 hover:text-green-600'
                  }`}
                >
                  <Check size={16} />
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={`font-medium ${
                      t.status === 'completed' ? 'line-through' : ''
                    }`}
                  >
                    {t.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className={`rounded-full px-2 py-0.5 ${cat.color}`}>{cat.label}</span>
                    {t.scheduledStart && (
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {format(new Date(t.scheduledStart), 'MMM d, HH:mm')}
                        {t.durationMinutes && ` · ${t.durationMinutes}m`}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(t._id)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
