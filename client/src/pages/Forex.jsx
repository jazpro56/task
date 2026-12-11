import { useEffect, useState } from 'react';
import { getForexJournal, createTask } from '../services/api';
import { format } from 'date-fns';
import { formatUGX } from '../utils/currency';
import { Plus, TrendingUp, TrendingDown } from 'lucide-react';

const emptyTrade = {
  title: '',
  pair: 'EURUSD',
  direction: 'buy',
  entryPrice: '',
  exitPrice: '',
  lotSize: '0.01',
  profitLoss: '',
  notes: '',
  strategy: '',
  scheduledStart: new Date().toISOString().slice(0, 16),
};

export default function Forex() {
  const [summary, setSummary] = useState(null);
  const [trades, setTrades] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyTrade);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getForexJournal()
      .then((res) => {
        setSummary(res.data.summary);
        setTrades(res.data.trades);
      })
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
        title: form.title || `${form.direction.toUpperCase()} ${form.pair}`,
        category: 'forex',
        scheduledStart: new Date(form.scheduledStart).toISOString(),
        status: 'completed',
        forexJournal: {
          pair: form.pair,
          direction: form.direction,
          entryPrice: Number(form.entryPrice) || 0,
          exitPrice: Number(form.exitPrice) || 0,
          lotSize: Number(form.lotSize) || 0.01,
          profitLoss: Number(form.profitLoss) || 0,
          notes: form.notes,
          strategy: form.strategy,
        },
      });
      setForm(emptyTrade);
      setShowForm(false);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save trade');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Forex Journal</h2>
          <p className="text-slate-500">Track your trades and performance</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} /> Log Trade
        </button>
      </div>

      {/* Summary cards */}
      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card">
            <p className="text-sm text-slate-500">Total Trades</p>
            <p className="text-2xl font-bold">{summary.totalTrades}</p>
          </div>
          <div className="card">
            <p className="text-sm text-slate-500">Wins</p>
            <p className="text-2xl font-bold text-green-600">{summary.wins}</p>
          </div>
          <div className="card">
            <p className="text-sm text-slate-500">Losses</p>
            <p className="text-2xl font-bold text-red-600">{summary.losses}</p>
          </div>
          <div className="card">
            <p className="text-sm text-slate-500">Total P&L</p>
            <p
              className={`text-2xl font-bold ${
                summary.totalPnL >= 0 ? 'text-green-600' : 'text-red-600'
              }`}
            >
              {summary.totalPnL < 0 ? '-' : ''}
              {formatUGX(Math.abs(summary.totalPnL))}
            </p>
          </div>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="card space-y-4">
          <h3 className="font-semibold">Log a Trade</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label">Title (optional)</label>
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. London breakout"
              />
            </div>
            <div>
              <label className="label">Pair</label>
              <input
                className="input"
                value={form.pair}
                onChange={(e) => setForm({ ...form, pair: e.target.value.toUpperCase() })}
                required
              />
            </div>
            <div>
              <label className="label">Direction</label>
              <select
                className="input"
                value={form.direction}
                onChange={(e) => setForm({ ...form, direction: e.target.value })}
              >
                <option value="buy">Buy</option>
                <option value="sell">Sell</option>
              </select>
            </div>
            <div>
              <label className="label">Entry Price</label>
              <input
                type="number"
                step="any"
                className="input"
                value={form.entryPrice}
                onChange={(e) => setForm({ ...form, entryPrice: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Exit Price</label>
              <input
                type="number"
                step="any"
                className="input"
                value={form.exitPrice}
                onChange={(e) => setForm({ ...form, exitPrice: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Lot Size</label>
              <input
                type="number"
                step="0.01"
                className="input"
                value={form.lotSize}
                onChange={(e) => setForm({ ...form, lotSize: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Profit / Loss (UGX)</label>
              <input
                type="number"
                step="any"
                className="input"
                value={form.profitLoss}
                onChange={(e) => setForm({ ...form, profitLoss: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="label">Date & Time</label>
              <input
                type="datetime-local"
                className="input"
                value={form.scheduledStart}
                onChange={(e) => setForm({ ...form, scheduledStart: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Strategy</label>
              <input
                className="input"
                value={form.strategy}
                onChange={(e) => setForm({ ...form, strategy: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea
              className="input"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary">
              Save Trade
            </button>
            <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Trades list */}
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : trades.length === 0 ? (
        <div className="card text-center text-slate-400">No trades logged yet</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Pair</th>
                <th className="px-3 py-2">Dir</th>
                <th className="px-3 py-2">Entry</th>
                <th className="px-3 py-2">Exit</th>
                <th className="px-3 py-2">Lots</th>
                <th className="px-3 py-2">P&L</th>
                <th className="px-3 py-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => {
                const j = t.forexJournal || {};
                const pnl = j.profitLoss || 0;
                return (
                  <tr key={t._id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {t.scheduledStart
                        ? format(new Date(t.scheduledStart), 'MMM d, HH:mm')
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 font-medium">{j.pair}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium ${
                          j.direction === 'buy'
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {j.direction === 'buy' ? (
                          <TrendingUp size={12} />
                        ) : (
                          <TrendingDown size={12} />
                        )}
                        {j.direction}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">{j.entryPrice}</td>
                    <td className="px-3 py-2.5">{j.exitPrice}</td>
                    <td className="px-3 py-2.5">{j.lotSize}</td>
                    <td
                      className={`px-3 py-2.5 font-semibold ${
                        pnl >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {pnl >= 0 ? '+' : '-'}
                      {formatUGX(Math.abs(pnl))}
                    </td>
                    <td className="px-3 py-2.5 max-w-[180px] truncate text-slate-500">
                      {j.notes || j.strategy || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
