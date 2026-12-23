import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BedDouble,
  Bus,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { User as FirebaseUser } from 'firebase/auth';
import { authFetch } from '../lib/firebase.ts';
import { CURRENCIES, formatMoney } from '../lib/currency.ts';
import type {
  CurrencyCode,
  ExpenseCategory,
  SavedTripRecord,
  TripExpenseItem,
} from '../types/travel.ts';

interface ExpenseTrackerViewProps {
  user: FirebaseUser | null;
  trips: SavedTripRecord[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  onSignIn: () => void;
  onNotify: (msg: string, type?: 'info' | 'error') => void;
}

const CATEGORIES: Array<{ id: ExpenseCategory; label: string; color: string }> = [
  { id: 'hotel', label: 'Hotel', color: '#001B3D' },
  { id: 'food', label: 'Food', color: '#0D9488' },
  { id: 'transport', label: 'Transport', color: '#0284C7' },
  { id: 'shopping', label: 'Shopping', color: '#00D6C9' },
  { id: 'other', label: 'Other', color: '#64748B' },
];

function getCatIcon(cat: ExpenseCategory) {
  switch (cat) {
    case 'hotel':
      return <BedDouble className="w-4 h-4" />;
    case 'food':
      return <Utensils className="w-4 h-4" />;
    case 'transport':
      return <Bus className="w-4 h-4" />;
    case 'shopping':
      return <ShoppingBag className="w-4 h-4" />;
    default:
      return <Wallet className="w-4 h-4" />;
  }
}

export function ExpenseTrackerView({
  user,
  trips,
  currency,
  rates,
  onSignIn,
  onNotify,
}: ExpenseTrackerViewProps) {
  const [expenses, setExpenses] = useState<TripExpenseItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTripId, setSelectedTripId] = useState<string>('all');
  const [customBudgetUsd, setCustomBudgetUsd] = useState<number>(1500);
  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');

  // Form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [originalAmount, setOriginalAmount] = useState('');
  const [originalCurrency, setOriginalCurrency] = useState<CurrencyCode>(currency);
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [tripIdInput, setTripIdInput] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOriginalCurrency(currency);
  }, [currency]);

  const loadExpenses = async () => {
    if (!user) {
      setExpenses([]);
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/api/expenses');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load expenses.');
      setExpenses(data.expenses ?? []);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load expenses.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadExpenses();
  }, [user]);

  const selectedTrip = useMemo(
    () =>
      selectedTripId !== 'all'
        ? trips.find((t) => String(t.id) === selectedTripId) ?? null
        : null,
    [selectedTripId, trips],
  );

  const scopedExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (selectedTripId !== 'all' && String(e.tripId ?? '') !== selectedTripId) return false;
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      return true;
    });
  }, [expenses, selectedTripId, catFilter]);

  const budgetScopeExpenses = useMemo(() => {
    return expenses.filter((e) =>
      selectedTripId === 'all' ? true : String(e.tripId ?? '') === selectedTripId,
    );
  }, [expenses, selectedTripId]);

  const totalBudgetUsd = selectedTrip ? selectedTrip.budgetUsd : customBudgetUsd;
  const totalSpentUsd = budgetScopeExpenses.reduce((sum, e) => sum + e.amountUsd, 0);
  const remainingUsd = totalBudgetUsd - totalSpentUsd;
  const isOverBudget = remainingUsd < 0;

  const chartData = useMemo(() => {
    const rate = rates[currency] || 1;
    return CATEGORIES.map((c) => {
      const usdSum = budgetScopeExpenses
        .filter((e) => e.category === c.id)
        .reduce((sum, e) => sum + e.amountUsd, 0);
      return {
        id: c.id,
        name: c.label,
        color: c.color,
        usd: usdSum,
        value: Number((usdSum * rate).toFixed(2)),
      };
    });
  }, [budgetScopeExpenses, currency, rates]);

  const nonZeroChartData = chartData.filter((d) => d.usd > 0);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('food');
    setOriginalAmount('');
    setOriginalCurrency(currency);
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setTripIdInput(selectedTripId !== 'all' ? selectedTripId : '');
    setNotes('');
  };

  const handleEdit = (item: TripExpenseItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setCategory(item.category);
    setOriginalAmount(String(item.originalAmount));
    setOriginalCurrency(item.originalCurrency);
    setExpenseDate(item.expenseDate);
    setTripIdInput(item.tripId ? String(item.tripId) : '');
    setNotes(item.notes);
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    const amt = Number(originalAmount);
    if (!title.trim() || !Number.isFinite(amt) || amt < 0) {
      onNotify('Please enter a valid expense title and amount.', 'error');
      return;
    }
    const rate = rates[originalCurrency] || 1;
    const amountUsd = Number((amt / rate).toFixed(4));
    const payload = {
      tripId: tripIdInput ? Number(tripIdInput) : null,
      title: title.trim(),
      category,
      originalAmount: amt,
      originalCurrency,
      amountUsd,
      expenseDate,
      notes: notes.trim(),
    };

    setSaving(true);
    try {
      const res = await authFetch(editingId ? `/api/expenses/${editingId}` : '/api/expenses', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save expense.');
      if (editingId) {
        setExpenses((prev) => prev.map((x) => (x.id === editingId ? data.expense : x)));
        onNotify('Expense updated.');
      } else {
        setExpenses((prev) => [data.expense, ...prev]);
        onNotify('Expense added.');
      }
      resetForm();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save expense.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/expenses/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setExpenses((prev) => prev.filter((x) => x.id !== id));
      if (editingId === id) resetForm();
      onNotify('Expense deleted.');
    } catch {
      onNotify('Unable to delete expense.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F8FC] pb-16">
      <section className="bg-gradient-to-br from-[#001B3D] via-[#002B50] to-[#0B3C5D] text-white pt-10 pb-14 px-4 sm:px-6 lg:px-8 border-b border-[#00D6C9]/20">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00D6C9]/15 border border-[#00D6C9]/30 text-[#5EEAD4] text-xs font-semibold mb-3">
              <Wallet className="w-3.5 h-3.5" />
              PostgreSQL Synced · Multi-Currency
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
              Travel Expense Tracker
            </h1>
            <p className="text-sm sm:text-base text-white/75 mt-2 max-w-2xl">
              Track hotel, food, transport, shopping, and other travel costs, link them to your saved trips, and stay within budget in {currency}.
            </p>
          </div>
          {user && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedTripId}
                onChange={(e) => {
                  setSelectedTripId(e.target.value);
                  if (e.target.value !== 'all' && !editingId) setTripIdInput(e.target.value);
                }}
                aria-label="Filter by saved trip"
                className="px-3.5 py-2.5 rounded-xl bg-white text-[#001B3D] text-xs font-semibold cursor-pointer"
              >
                <option value="all">All Expenses &amp; Trips</option>
                {trips.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.title} ({t.destination})
                  </option>
                ))}
              </select>
              {!selectedTrip && (
                <div className="flex items-center gap-1.5 bg-white/10 border border-white/20 rounded-xl px-3 py-1.5 text-xs">
                  <span className="text-white/70">Target (USD):</span>
                  <input
                    type="number"
                    min={50}
                    step={50}
                    value={customBudgetUsd}
                    onChange={(e) => setCustomBudgetUsd(Math.max(0, Number(e.target.value) || 0))}
                    className="w-20 bg-white text-[#001B3D] font-mono font-semibold px-2 py-1 rounded-md text-xs"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 -mt-6 space-y-6">
        {!user ? (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center shadow-sm space-y-4">
            <Wallet className="w-10 h-10 text-[#0D9488] mx-auto" />
            <h2 className="font-display font-bold text-xl text-[#001B3D]">Sign in to track your travel budget</h2>
            <p className="text-sm text-[#475569] max-w-md mx-auto">
              Your expenses are stored privately per account in PostgreSQL and automatically convert across all 9 supported currencies.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-6 py-2.5 rounded-xl bg-[#001B3D] hover:bg-[#0D9488] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Sign In with Google
            </button>
          </div>
        ) : (
          <>
            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
                <div className="text-xs font-medium text-[#64748B]">
                  {selectedTrip ? 'Linked Trip Budget' : 'Total Travel Budget'}
                </div>
                <div className="font-mono font-bold text-2xl text-[#001B3D] mt-1 tabular-nums">
                  {formatMoney(totalBudgetUsd, currency, rates)}
                </div>
                {selectedTrip && (
                  <div className="text-[11px] text-[#0D9488] mt-1 truncate">{selectedTrip.destination}</div>
                )}
              </div>
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
                <div className="text-xs font-medium text-[#64748B]">Total Spent</div>
                <div className="font-mono font-bold text-2xl text-[#0284C7] mt-1 tabular-nums">
                  {formatMoney(totalSpentUsd, currency, rates)}
                </div>
                <div className="text-[11px] text-[#64748B] mt-1">
                  {totalBudgetUsd > 0 ? `${Math.round((totalSpentUsd / totalBudgetUsd) * 100)}% of budget used` : 'No budget set'}
                </div>
              </div>
              <div className={`border rounded-2xl p-5 shadow-sm ${isOverBudget ? 'bg-red-50 border-red-200' : 'bg-white border-[#E2E8F0]'}`}>
                <div className="text-xs font-medium text-[#64748B]">Remaining Budget</div>
                <div className={`font-mono font-bold text-2xl mt-1 tabular-nums ${isOverBudget ? 'text-red-700' : 'text-[#0D9488]'}`}>
                  {formatMoney(remainingUsd, currency, rates)}
                </div>
                {isOverBudget && (
                  <div className="text-[11px] text-red-700 mt-1 inline-flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Over budget
                  </div>
                )}
              </div>
              <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
                <div className="text-xs font-medium text-[#64748B]">Recorded Expenses</div>
                <div className="font-mono font-bold text-2xl text-[#001B3D] mt-1 tabular-nums">
                  {budgetScopeExpenses.length}
                </div>
                <div className="text-[11px] text-[#64748B] mt-1">Across 5 categories</div>
              </div>
            </div>

            {/* Add / Edit Form + Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSubmit}
                className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4 h-fit"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-lg text-[#001B3D] flex items-center gap-2">
                    <Plus className="w-5 h-5 text-[#0D9488]" />
                    {editingId ? 'Edit Expense' : 'Add Expense'}
                  </h2>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs text-[#64748B] hover:text-[#001B3D] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" /> Cancel
                    </button>
                  )}
                </div>

                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">Description</span>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Airport cab, Boutique hotel night"
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm focus:outline-2 focus:outline-[#00D6C9]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">Category</span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">Date</span>
                    <input
                      type="date"
                      required
                      value={expenseDate}
                      onChange={(e) => setExpenseDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm tabular-nums"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block col-span-2">
                    <span className="text-xs font-semibold text-[#334155]">Amount</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={originalAmount}
                      onChange={(e) => setOriginalAmount(e.target.value)}
                      placeholder="0.00"
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">Currency</span>
                    <select
                      value={originalCurrency}
                      onChange={(e) => setOriginalCurrency(e.target.value as CurrencyCode)}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-2 py-2 text-sm font-mono bg-white"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>{c.code}</option>
                      ))}
                    </select>
                  </label>
                </div>

                {trips.length > 0 && (
                  <label className="block">
                    <span className="text-xs font-semibold text-[#334155]">Connect to Saved Trip (optional)</span>
                    <select
                      value={tripIdInput}
                      onChange={(e) => setTripIdInput(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm bg-white"
                    >
                      <option value="">No specific trip</option>
                      {trips.map((t) => (
                        <option key={t.id} value={String(t.id)}>{t.title}</option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="block">
                  <span className="text-xs font-semibold text-[#334155]">Notes (optional)</span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Payment method, receipt note..."
                    className="mt-1 w-full rounded-xl border border-[#CBD5E1] px-3 py-2 text-sm"
                  />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {saving ? 'Saving...' : editingId ? 'Update Expense' : 'Add Expense'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-6">
                <h2 className="font-display font-bold text-lg text-[#001B3D]">Spending Breakdown ({currency})</h2>
                {nonZeroChartData.length === 0 ? (
                  <div className="py-12 text-center text-sm text-[#64748B]">
                    Add your first expense to see category charts and budget summaries.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={nonZeroChartData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={48}
                            outerRadius={78}
                            paddingAngle={3}
                          >
                            {nonZeroChartData.map((entry) => (
                              <Cell key={entry.id} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(val) => `${currency} ${Number(val).toLocaleString()}`} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(val) => `${currency} ${Number(val).toLocaleString()}`} />
                          <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                            {chartData.map((entry) => (
                              <Cell key={entry.id} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-[#F1F5F9]">
                  {chartData.map((c) => (
                    <div key={c.id} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <div className="text-[11px] font-medium text-[#64748B] flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                        {c.name}
                      </div>
                      <div className="font-mono font-bold text-xs text-[#001B3D] mt-1 tabular-nums">
                        {formatMoney(c.usd, currency, rates)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Expense History Table */}
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="font-display font-bold text-lg text-[#001B3D]">Expense History</h2>
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'hotel', 'food', 'transport', 'shopping', 'other'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCatFilter(c)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer border ${
                        catFilter === c
                          ? 'bg-[#001B3D] text-white border-[#001B3D]'
                          : 'bg-white text-[#475569] border-[#CBD5E1]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="py-8 text-center text-sm text-[#64748B]">Loading expenses...</div>
              ) : scopedExpenses.length === 0 ? (
                <div className="py-10 text-center text-sm text-[#64748B]">
                  No expenses recorded for this filter yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] text-left text-xs text-[#64748B]">
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 px-3">Expense</th>
                        <th className="py-2.5 px-3">Category</th>
                        <th className="py-2.5 px-3">Original</th>
                        <th className="py-2.5 px-3 text-right">Converted ({currency})</th>
                        <th className="py-2.5 pl-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {scopedExpenses.map((item) => (
                        <tr key={item.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 pr-4 font-mono text-xs text-[#475569] whitespace-nowrap">
                            {item.expenseDate}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-[#001B3D]">{item.title}</div>
                            {item.notes && <div className="text-xs text-[#64748B]">{item.notes}</div>}
                          </td>
                          <td className="py-3 px-3 capitalize text-xs text-[#334155]">
                            <span className="inline-flex items-center gap-1.5">
                              {getCatIcon(item.category)} {item.category}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-[#475569] whitespace-nowrap">
                            {item.originalCurrency} {item.originalAmount.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-xs text-[#001B3D] text-right whitespace-nowrap tabular-nums">
                            {formatMoney(item.amountUsd, currency, rates)}
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleEdit(item)}
                              aria-label="Edit expense"
                              className="p-1.5 rounded-lg border border-[#CBD5E1] text-[#001B3D] hover:bg-[#F0F7FF] mr-1.5 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(item.id)}
                              aria-label="Delete expense"
                              className="p-1.5 rounded-lg border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
