import { useEffect, useState } from 'react';
import { getTasks, createTask, updateTask, deleteTask } from '../services/api';
import { format, isPast } from 'date-fns';
import { Plus, Trash2, Check, AlertCircle } from 'lucide-react';

const emptyForm = {
  title: '',
  subject: '',
  description: '',
  dueDate: '',
  priority: 'medium',
};

export default function Academic() {
  const [tasks, setTasks] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getTasks({ category: 'academic' })
      .then((res) => setTasks(res.data.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    window.addEventListener('dashboard:refresh', load);
    return () => window.removeEventListener('dashboard:refresh', load);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await createTask({
        ...form,
        category: 'academic',
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        scheduledStart: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        status: 'pending',
      });
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed');
    }
  };

  const toggleComplete = async (task) => {
    await updateTask(task._id, {
      status: task.status === 'completed' ? 'pending' : 'completed',
    });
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
          <h2 className="text-2xl font-bold">Academic Tasks</h2>
          <p className="text-slate-500">Assignments, exams, study sessions</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} /> Add Task
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card space-y-4">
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
              <label className="label">Subject</label>
              <input
                className="input"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="e.g. Mathematics"
              />
            </div>
            <div>
              <label className="label">Due Date</label>
              <input
                type="datetime-local"
                className="input"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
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
            <label className="label">Notes</label>
            <textarea
              className="input"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary">
              Save
            </button>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="card text-center text-slate-400">No academic tasks yet</div>
      ) : (
        <div className="space-y-3">
          {tasks.map((t) => {
            const overdue =
              t.dueDate && isPast(new Date(t.dueDate)) && t.status !== 'completed';
            return (
              <div
                key={t._id}
                className={`card flex flex-wrap items-center gap-4 ${
                  t.status === 'completed' ? 'opacity-60' : ''
                } ${overdue ? 'border-red-300 bg-red-50' : ''}`}
              >
                <button
                  onClick={() => toggleComplete(t)}
                  className={`rounded-full p-1.5 ${
                    t.status === 'completed'
                      ? 'bg-green-100 text-green-600'
                      : 'bg-slate-100 text-slate-400 hover:bg-green-50'
                  }`}
                >
                  <Check size={16} />
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`font-medium ${t.status === 'completed' ? 'line-through' : ''}`}>
                    {t.title}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500">
                    {t.subject && (
                      <span className="rounded bg-purple-100 px-2 py-0.5 text-purple-700">
                        {t.subject}
                      </span>
                    )}
                    {t.dueDate && (
                      <span className={overdue ? 'flex items-center gap-1 text-red-600' : ''}>
                        {overdue && <AlertCircle size={12} />}
                        Due {format(new Date(t.dueDate), 'MMM d, HH:mm')}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(t._id)}
                  className="rounded p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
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
