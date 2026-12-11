import { useEffect, useState } from 'react';
import { getAlerts, markAlertRead, markAllAlertsRead, deleteAlert } from '../services/api';
import { format } from 'date-fns';
import { Bell, Check, Trash2, CheckCheck } from 'lucide-react';

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getAlerts()
      .then((res) => {
        setAlerts(res.data.data);
        setUnreadCount(res.data.unreadCount);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    window.addEventListener('dashboard:refresh', load);
    return () => window.removeEventListener('dashboard:refresh', load);
  }, []);

  const handleRead = async (id) => {
    await markAlertRead(id);
    load();
  };

  const handleReadAll = async () => {
    await markAllAlertsRead();
    load();
  };

  const handleDelete = async (id) => {
    await deleteAlert(id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Alerts</h2>
          <p className="text-slate-500">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button className="btn-secondary" onClick={handleReadAll}>
            <CheckCheck size={16} /> Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : alerts.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 py-12 text-slate-400">
          <Bell size={32} />
          <p>No alerts yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {alerts.map((a) => (
            <div
              key={a._id}
              className={`card flex items-start gap-3 py-3 ${
                !a.isRead ? 'border-l-4 border-l-amber-400 bg-amber-50/50' : ''
              }`}
            >
              <div className="mt-0.5 rounded-full bg-slate-100 p-2">
                <Bell size={16} className="text-slate-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.title}</p>
                <p className="text-sm text-slate-600">{a.message}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {format(new Date(a.createdAt), 'MMM d, yyyy · HH:mm')} · {a.type}
                </p>
              </div>
              <div className="flex gap-1">
                {!a.isRead && (
                  <button
                    onClick={() => handleRead(a._id)}
                    className="rounded p-1.5 text-slate-400 hover:bg-green-50 hover:text-green-600"
                    title="Mark as read"
                  >
                    <Check size={16} />
                  </button>
                )}
                <button
                  onClick={() => handleDelete(a._id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
