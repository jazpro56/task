import { useEffect, useState } from 'react';
import { getTasks, createTask, deleteTask } from '../services/api';
import { format } from 'date-fns';
import { Plus, Trash2, Smile, Meh, Frown } from 'lucide-react';

const MOODS = [
  { value: 'great', label: 'Great', icon: Smile, color: 'text-green-500' },
  { value: 'good', label: 'Good', icon: Smile, color: 'text-emerald-500' },
  { value: 'okay', label: 'Okay', icon: Meh, color: 'text-amber-500' },
  { value: 'bad', label: 'Bad', icon: Frown, color: 'text-orange-500' },
  { value: 'terrible', label: 'Terrible', icon: Frown, color: 'text-red-500' },
];

export default function Diary() {
  const [entries, setEntries] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mood, setMood] = useState('good');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getTasks({ category: 'diary' })
      .then((res) => setEntries(res.data.data))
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
        title: title || `Diary – ${format(new Date(), 'MMM d')}`,
        description,
        category: 'diary',
        mood,
        scheduledStart: new Date().toISOString(),
        status: 'completed',
      });
      setTitle('');
      setDescription('');
      setMood('good');
      setShowForm(false);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this entry?')) return;
    await deleteTask(id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Diary</h2>
          <p className="text-slate-500">Daily reflections and plans</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} /> New Entry
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <label className="label">Title</label>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Optional title"
            />
          </div>
          <div>
            <label className="label">How are you feeling?</label>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMood(m.value)}
                  className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-sm ${
                    mood === m.value
                      ? 'bg-primary-100 ring-2 ring-primary-500'
                      : 'bg-slate-100'
                  }`}
                >
                  <m.icon size={16} className={m.color} />
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Entry</label>
            <textarea
              className="input"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder="Write your thoughts, plans for tomorrow..."
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary">
              Save Entry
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
      ) : entries.length === 0 ? (
        <div className="card text-center text-slate-400">No diary entries yet</div>
      ) : (
        <div className="space-y-4">
          {entries.map((e) => {
            const moodObj = MOODS.find((m) => m.value === e.mood);
            return (
              <div key={e._id} className="card">
                <div className="mb-2 flex items-start justify-between">
                  <div>
                    <p className="font-semibold">{e.title}</p>
                    <p className="text-xs text-slate-500">
                      {format(new Date(e.createdAt), 'EEEE, MMM d, yyyy · HH:mm')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {moodObj && (
                      <span className={`flex items-center gap-1 text-sm ${moodObj.color}`}>
                        <moodObj.icon size={16} />
                        {moodObj.label}
                      </span>
                    )}
                    <button
                      onClick={() => handleDelete(e._id)}
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap text-sm text-slate-700">{e.description}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
