import { useEffect, useState } from 'react';
import {
  getTransactions,
  createTransaction,
  deleteTransaction,
  getMonthlySummary,
} from '../services/api';
import { format } from 'date-fns';
import { formatUGX } from '../utils/currency';
import { Plus, Trash2, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';

const EXPENSE_CATEGORIES = [
  'food',
  'transport',
  'rent',
  'utilities',
  'entertainment',
  'shopping',
  'health',
  'education',
  'forex-loss',
  'other',
];
const INCOME_CATEGORIES = ['salary', 'freelance', 'forex-profit', 'gift', 'other'];

const emptyForm = {
  type: 'expense',
  amount: '',
  category: 'food',
  description: '',
  date: new Date().toISOString().slice(0, 10),
  paymentMethod: 'cash',
};

export default function Finance() {
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({ income: 0, expense: 0, balance: 0 });
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    getTransactions()
      .then((res) => {
        setTransactions(res.data.data);
        setSummary(res.data.summary);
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
      await createTransaction({
        ...form,
        amount: Number(form.amount),
        date: new Date(form.date).toISOString(),
      });
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add transaction');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this transaction?')) return;
    await deleteTransaction(id);
    load();
  };

  const categories = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold">Finance Tracker</h2>
          <p className="text-slate-500">Income, expenses & alerts for large spends</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm(!showForm)}>
          <Plus size={18} /> Add Transaction
        </button>
      </div>

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card flex items-center gap-3">
          <ArrowUpCircle className="text-green-500" size={28} />
          <div>
            <p className="text-sm text-slate-500">Income</p>
            <p className="text-xl font-bold text-green-600">{formatUGX(summary.income)}</p>
          </div>
        </div>
        <div className="card flex items-center gap-3">
          <ArrowDownCircle className="text-red-500" size={28} />
          <div>
            <p className="text-sm text-slate-500">Expenses</p>
            <p className="text-xl font-bold text-red-600">{formatUGX(summary.expense)}</p>
          </div>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Balance</p>
          <p
            className={`text-xl font-bold ${
              summary.balance >= 0 ? 'text-slate-900' : 'text-red-600'
            }`}
          >
            {formatUGX(summary.balance)}
          </p>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card space-y-4">
          <h3 className="font-semibold">New Transaction</h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="label">Type</label>
              <select
                className="input"
                value={form.type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type: e.target.value,
                    category: e.target.value === 'income' ? 'salary' : 'food',
                  })
                }
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </div>
            <div>
              <label className="label">Amount</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="input"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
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
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Date</label>
              <input
                type="date"
                className="input"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Payment Method</label>
              <select
                className="input"
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="mobile-money">Mobile Money</option>
                <option value="bank">Bank</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="label">Description</label>
              <input
                className="input"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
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

      {/* List */}
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-600 border-t-transparent" />
        </div>
      ) : transactions.length === 0 ? (
        <div className="card text-center text-slate-400">No transactions yet</div>
      ) : (
        <div className="space-y-2">
          {transactions.map((t) => (
            <div
              key={t._id}
              className="card flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="flex items-center gap-3">
                {t.type === 'income' ? (
                  <ArrowUpCircle className="text-green-500" size={20} />
                ) : (
                  <ArrowDownCircle className="text-red-500" size={20} />
                )}
                <div>
                  <p className="font-medium capitalize">{t.category}</p>
                  <p className="text-xs text-slate-500">
                    {format(new Date(t.date), 'MMM d, yyyy')}
                    {t.description && ` · ${t.description}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`font-semibold ${
                    t.type === 'income' ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {t.type === 'income' ? '+' : '-'}{formatUGX(t.amount)}
                </span>
                <button
                  onClick={() => handleDelete(t._id)}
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
