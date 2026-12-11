import { useEffect, useState, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { getTasks, getTransactions, getAlerts, getAiBriefing } from '../services/api';
import { formatUGX } from '../utils/currency';
import {
  CheckSquare,
  TrendingUp,
  Wallet,
  Bell,
  ArrowRight,
  Sparkles,
  Volume2,
  Loader2,
} from 'lucide-react';

function formatTaskSchedule(scheduledStart) {
  if (!scheduledStart) return '';
  const parsed = new Date(scheduledStart);
  if (Number.isNaN(parsed.getTime())) return '';
  return ` · ${format(parsed, 'MMM d, HH:mm')}`;
}

export default function Dashboard() {
  const [tasks, setTasks] = useState([]);
  const [finance, setFinance] = useState({ income: 0, expense: 0, balance: 0 });
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [briefing, setBriefing] = useState(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingError, setBriefingError] = useState('');
  const audioRef = useRef(null);

  const loadDashboard = useCallback(() => {
    Promise.all([
      getTasks({ status: 'pending' }),
      getTransactions(),
      getAlerts({ unread: true }),
    ])
      .then(([tasksRes, txRes, alertsRes]) => {
        const taskList = Array.isArray(tasksRes?.data?.data) ? tasksRes.data.data : [];
        const alertList = Array.isArray(alertsRes?.data?.data) ? alertsRes.data.data : [];
        setTasks(taskList.slice(0, 5));
        setFinance(
          txRes?.data?.summary ?? { income: 0, expense: 0, balance: 0 }
        );
        setAlerts(alertList.slice(0, 5));
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadDashboard();
    window.addEventListener('dashboard:refresh', loadDashboard);
    return () => window.removeEventListener('dashboard:refresh', loadDashboard);
  }, [loadDashboard]);

  const handleBriefing = async (speak = false) => {
    setBriefingError('');
    setBriefingLoading(true);
    try {
      const res = await getAiBriefing({ speak });
      const data = res?.data?.data;
      setBriefing(data ?? null);
      if (data?.audio?.data) {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        const audio = new Audio(
          `data:${data.audio.mimeType || 'audio/wav'};base64,${data.audio.data}`
        );
        audioRef.current = audio;
        audio.play().catch(() => {});
      }
    } catch (err) {
      setBriefingError(
        err.response?.data?.message || err.message || 'Could not generate briefing'
      );
    } finally {
      setBriefingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  const cards = [
    {
      title: 'Pending Tasks',
      value: tasks.length,
      icon: CheckSquare,
      color: 'bg-blue-500',
      link: '/tasks',
    },
    {
      title: 'Balance',
      value: formatUGX(finance.balance),
      icon: Wallet,
      color: 'bg-emerald-500',
      link: '/finance',
    },
    {
      title: 'Income',
      value: formatUGX(finance.income),
      icon: TrendingUp,
      color: 'bg-green-500',
      link: '/finance',
    },
    {
      title: 'Unread Alerts',
      value: alerts.length,
      icon: Bell,
      color: 'bg-amber-500',
      link: '/alerts',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Dashboard</h2>
        <p className="text-slate-500">Overview of your day and finances</p>
      </div>

      {/* Gemini Cross-Domain Daily Briefing */}
      <div className="card border-primary-100 bg-gradient-to-r from-white via-primary-50/40 to-indigo-50/40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-primary-600 p-2.5 text-white shadow-sm">
              <Sparkles size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">
                Gemini Daily Briefing
              </h3>
              <p className="text-xs text-slate-500">
                Cross-domain insights across Tasks, Forex, Finance, Academic & Diary
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleBriefing(false)}
              disabled={briefingLoading}
              className="btn-secondary text-xs"
            >
              {briefingLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              Generate Briefing
            </button>
            <button
              type="button"
              onClick={() => handleBriefing(true)}
              disabled={briefingLoading}
              className="btn-primary text-xs"
            >
              {briefingLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Volume2 size={14} />
              )}
              Play Voice Briefing
            </button>
          </div>
        </div>

        {briefingError && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {briefingError}
          </p>
        )}

        {briefing && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white/90 p-4 text-sm text-slate-700">
            <p className="whitespace-pre-wrap leading-relaxed">{briefing.text}</p>
            {briefing.audio?.data && (
              <audio
                controls
                className="mt-3 w-full"
                src={`data:${briefing.audio.mimeType || 'audio/wav'};base64,${briefing.audio.data}`}
              />
            )}
            {briefing.ttsWarning && (
              <p className="mt-2 text-xs text-amber-600">
                Audio synthesis note: {briefing.ttsWarning}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link
            key={c.title}
            to={c.link}
            className="card flex items-center gap-4 transition hover:shadow-md"
          >
            <div className={`rounded-xl p-3 text-white ${c.color}`}>
              <c.icon size={22} />
            </div>
            <div>
              <p className="text-sm text-slate-500">{c.title}</p>
              <p className="text-xl font-bold">{c.value}</p>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming tasks */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">Upcoming Tasks</h3>
            <Link to="/tasks" className="text-sm text-primary-600 hover:underline">
              View all <ArrowRight size={14} className="inline" />
            </Link>
          </div>
          {tasks.length === 0 ? (
            <p className="text-sm text-slate-400">No pending tasks</p>
          ) : (
            <ul className="space-y-3">
              {tasks.map((t) => (
                <li
                  key={t._id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                >
                  <div>
                    <p className="font-medium text-sm">{t.title}</p>
                    <p className="text-xs text-slate-500 capitalize">
                      {t.category}
                      {formatTaskSchedule(t.scheduledStart)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      t.priority === 'high'
                        ? 'bg-red-100 text-red-700'
                        : t.priority === 'medium'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.priority}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent alerts */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">Recent Alerts</h3>
            <Link to="/alerts" className="text-sm text-primary-600 hover:underline">
              View all <ArrowRight size={14} className="inline" />
            </Link>
          </div>
          {alerts.length === 0 ? (
            <p className="text-sm text-slate-400">No unread alerts</p>
          ) : (
            <ul className="space-y-3">
              {alerts.map((a) => (
                <li key={a._id} className="rounded-lg bg-amber-50 px-3 py-2">
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-slate-600">{a.message}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}