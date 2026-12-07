'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Pencil,
  Plus,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { INCOME_CATEGORIES } from '@/lib/constants';
import { cn, formatCurrency, getLocalDateString, parseExpenseText } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import type { ExpenseCategory, FixedExpense, LedgerEntry } from '@/types/home';

export function BudgetTab() {
  const {
    members,
    currentMember,
    currentMemberId,
    ledger,
    income,
    expenseCategories,
    customCategories,
    budgetSettings,
    saveBudgetSettings,
    addLedgerEntry,
    updateLedgerEntry,
    deleteLedgerEntry,
    addIncomeEntry,
    deleteIncomeEntry,
    addCustomCategory,
    deleteCustomCategory,
  } = useHome();

  const [inputText, setInputText] = useState('');
  const [catOverride, setCatOverride] = useState<ExpenseCategory | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  // Modals
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [incomeAmount, setIncomeAmount] = useState('');
  const [incomeNote, setIncomeNote] = useState('');
  const [incomeCatIdx, setIncomeCatIdx] = useState(0);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftMonthlyBudget, setDraftMonthlyBudget] = useState(budgetSettings.monthlyBudget);
  const [draftSalaryDay, setDraftSalaryDay] = useState(budgetSettings.salaryDay);
  const [draftFixed, setDraftFixed] = useState<FixedExpense[]>(budgetSettings.fixedExpenses);
  const [newFixedName, setNewFixedName] = useState('');
  const [newFixedAmt, setNewFixedAmt] = useState('');
  const [newFixedDay, setNewFixedDay] = useState('1');
  const [newCatIcon, setNewCatIcon] = useState('🏷️');
  const [newCatLabel, setNewCatLabel] = useState('');

  // Edit transaction modal
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editCatLabel, setEditCatLabel] = useState('');

  const today = getLocalDateString();
  const currentMonthPrefix = today.slice(0, 7);

  // Live smart natural-language preview
  const liveParsed = useMemo(() => {
    const p = parseExpenseText(inputText, expenseCategories);
    if (!p) return null;
    return catOverride ? { ...p, cat: catOverride } : p;
  }, [inputText, expenseCategories, catOverride]);

  // Financial KPIs
  const metrics = useMemo(() => {
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const remainingDays = Math.max(1, daysInMonth - now.getDate() + 1);

    const monthEntries = ledger.filter((e) => e.date?.startsWith(currentMonthPrefix));
    const todayEntries = monthEntries.filter((e) => e.date === today);
    const monthIncomeEntries = income.filter((e) => e.date?.startsWith(currentMonthPrefix));
    const todayIncomeEntries = monthIncomeEntries.filter((e) => e.date === today);

    const monthSpent = monthEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const todaySpent = todayEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const monthIncomeTotal = monthIncomeEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);

    const monthlyRemaining = budgetSettings.monthlyBudget - monthSpent;
    const spentBeforeToday = monthSpent - todaySpent;
    const dailyAllowance = Math.max(
      0,
      Math.round((budgetSettings.monthlyBudget - spentBeforeToday) / remainingDays)
    );
    const dailyRemaining = dailyAllowance - todaySpent;
    const dailyRatio = dailyAllowance > 0 ? Math.max(0, Math.min(100, (dailyRemaining / dailyAllowance) * 100)) : 0;

    // Frequent shortcuts from recent entries
    const freqMap = new Map<string, { note: string; amount: number; cat: ExpenseCategory; count: number }>();
    for (const e of ledger.slice(0, 80)) {
      const key = `${e.note}_${e.amount}`;
      const cat = expenseCategories.find((c) => c.label === e.catLabel) || expenseCategories[expenseCategories.length - 1];
      const existing = freqMap.get(key);
      if (existing) existing.count += 1;
      else freqMap.set(key, { note: e.note, amount: e.amount, cat, count: 1 });
    }
    const shortcuts = [...freqMap.values()].sort((a, b) => b.count - a.count).slice(0, 6);

    return {
      monthSpent,
      todaySpent,
      monthIncomeTotal,
      monthlyRemaining,
      dailyAllowance,
      dailyRemaining,
      dailyRatio,
      todayEntries: [...todayEntries].reverse(),
      todayIncomeEntries: [...todayIncomeEntries].reverse(),
      shortcuts,
    };
  }, [ledger, income, currentMonthPrefix, today, budgetSettings.monthlyBudget, expenseCategories]);

  const effectiveMember = useMemo(() => {
    const id = selectedMemberId || currentMemberId;
    return members.find((m) => m.id === id) || currentMember;
  }, [selectedMemberId, currentMemberId, members, currentMember]);

  const handleSubmitQuickExpense = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || submitting) return;
    setSubmitting(true);
    try {
      // Call full-stack server parser API for consistent NL extraction
      const res = await fetch('/api/parse-expense', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: inputText,
          hour: new Date().getHours(),
          customCategories,
        }),
      });
      const data = (await res.json()) as { parsed: { amount: number; note: string; cat: ExpenseCategory } | null };
      const parsed = data.parsed || liveParsed;
      if (!parsed) return;

      const finalCat = catOverride || parsed.cat;
      await addLedgerEntry({
        amount: parsed.amount,
        note: parsed.note,
        category: finalCat,
        memberId: effectiveMember?.id,
        memberName: effectiveMember?.name,
      });
      setInputText('');
      setCatOverride(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(incomeAmount);
    if (!amt || amt <= 0) return;
    const cat = INCOME_CATEGORIES[incomeCatIdx];
    await addIncomeEntry({
      amount: amt,
      note: incomeNote.trim() || cat.label,
      catIcon: cat.icon,
      catLabel: cat.label,
    });
    setIncomeAmount('');
    setIncomeNote('');
    setIncomeModalOpen(false);
  };

  const openSettings = () => {
    setDraftMonthlyBudget(budgetSettings.monthlyBudget);
    setDraftSalaryDay(budgetSettings.salaryDay);
    setDraftFixed(budgetSettings.fixedExpenses);
    setSettingsOpen(true);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    saveBudgetSettings({
      monthlyBudget: Math.max(1000, Number(draftMonthlyBudget) || 15000),
      salaryDay: Math.min(28, Math.max(1, Number(draftSalaryDay) || 1)),
      fixedExpenses: draftFixed,
    });
    setSettingsOpen(false);
  };

  const openEditLedger = (entry: LedgerEntry) => {
    setEditingEntry(entry);
    setEditAmount(String(entry.amount));
    setEditNote(entry.note);
    setEditCatLabel(entry.catLabel);
  };

  const handleSaveEditLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const amt = parseFloat(editAmount);
    if (!amt || amt <= 0) return;
    const cat = expenseCategories.find((c) => c.label === editCatLabel) || expenseCategories[0];
    await updateLedgerEntry(editingEntry.id, {
      amount: amt,
      note: editNote.trim() || cat.label,
      catIcon: cat.icon,
      catLabel: cat.label,
      catBg: cat.bg,
      catColor: cat.color,
    });
    setEditingEntry(null);
  };

  const healthColor =
    metrics.dailyRemaining < 0
      ? 'text-rose-400'
      : metrics.dailyRatio < 30
      ? 'text-amber-400'
      : 'text-emerald-400';

  return (
    <div className="space-y-6 pb-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400 mb-1.5">
            <Wallet className="h-3 w-3" /> Copilot Money 智慧每日記帳
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">每日預算與快速記帳</h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIncomeModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs font-extrabold text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition"
          >
            <ArrowDownLeft className="h-3.5 w-3.5" /> 記錄收入
          </button>
          <button
            type="button"
            onClick={openSettings}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] transition"
          >
            <Settings className="h-3.5 w-3.5" /> 預算設定
          </button>
        </div>
      </div>

      {/* Copilot-Style Hero Daily Allowance Card + Monthly Pulse */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-3xl border border-[var(--border)] bg-gradient-to-br from-[var(--surface)] via-[var(--surface)] to-emerald-500/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              今日剩餘可用額度
            </span>
            <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)]">
              每日動態額度 {formatCurrency(metrics.dailyAllowance)}
            </span>
          </div>

          <div className="flex items-baseline justify-between gap-4">
            <div className={cn('text-4xl sm:text-5xl font-black tracking-tight', healthColor)}>
              {formatCurrency(metrics.dailyRemaining)}
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[var(--text-muted)]">今日已支出</div>
              <div className="text-base font-extrabold text-rose-400">
                {formatCurrency(metrics.todaySpent)}
              </div>
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-500',
                metrics.dailyRemaining < 0
                  ? 'bg-rose-500'
                  : metrics.dailyRatio < 30
                  ? 'bg-amber-400'
                  : 'bg-gradient-to-r from-emerald-400 to-sky-400'
              )}
              style={{ width: `${Math.max(4, metrics.dailyRatio)}%` }}
            />
          </div>
        </div>

        {/* Monthly Snapshot Cards */}
        <div className="lg:col-span-5 grid grid-cols-3 lg:grid-cols-1 gap-2.5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 flex lg:items-center lg:justify-between flex-col lg:flex-row">
            <span className="text-[11px] font-bold text-[var(--text-muted)]">本月總支出</span>
            <span className="text-lg font-black text-rose-400">{formatCurrency(metrics.monthSpent)}</span>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 flex lg:items-center lg:justify-between flex-col lg:flex-row">
            <span className="text-[11px] font-bold text-[var(--text-muted)]">月預算剩餘</span>
            <span
              className={cn(
                'text-lg font-black',
                metrics.monthlyRemaining >= 0 ? 'text-sky-400' : 'text-rose-400'
              )}
            >
              {formatCurrency(metrics.monthlyRemaining)}
            </span>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 flex lg:items-center lg:justify-between flex-col lg:flex-row">
            <span className="text-[11px] font-bold text-[var(--text-muted)]">本月總收入</span>
            <span className="text-lg font-black text-emerald-400">
              {formatCurrency(metrics.monthIncomeTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* Natural Language Quick-Add Card */}
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3.5">
        {/* Member selector */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
          <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">記帳成員：</span>
          {members.map((m) => {
            const active = (selectedMemberId || currentMemberId) === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMemberId(m.id)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold transition',
                  active
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                    : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                )}
              >
                <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                <span>{m.name}</span>
              </button>
            );
          })}
        </div>

        {/* Input row */}
        <form onSubmit={handleSubmitQuickExpense} className="flex gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (!e.target.value.trim()) setCatOverride(null);
            }}
            placeholder="自然語言記帳：150 晚餐 ／ 咖啡 85 ／ Costco鮮奶 320"
            className="flex-1 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 py-3 text-sm font-semibold focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!liveParsed || submitting}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 disabled:opacity-40 transition"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>

        {/* Smart Parsed Preview */}
        <div className="flex items-center gap-2 text-xs">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          {liveParsed ? (
            <span className="text-[var(--text)] font-semibold">
              自動辨識：{liveParsed.cat.icon} <strong>{liveParsed.note}</strong> ·{' '}
              <span className="text-emerald-400 font-black">{formatCurrency(liveParsed.amount)}</span> → 分類「
              {liveParsed.cat.label}」
            </span>
          ) : (
            <span className="text-[var(--text-muted)]">輸入金額與項目即自動辨識分類（可點下方覆寫分類）</span>
          )}
        </div>

        {/* Category Override Picker (visible when typing) */}
        {liveParsed && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {expenseCategories.map((c) => {
              const isSelected = liveParsed.cat.label === c.label;
              return (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setCatOverride(c)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition',
                    isSelected
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                      : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  <span>{c.icon}</span>
                  <span>{c.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Frequent Shortcuts */}
        {metrics.shortcuts.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 no-scrollbar">
            <span className="text-[11px] text-[var(--text-muted)] shrink-0">常記：</span>
            {metrics.shortcuts.map((s) => (
              <button
                key={`${s.note}_${s.amount}`}
                type="button"
                onClick={() =>
                  addLedgerEntry({
                    amount: s.amount,
                    note: s.note,
                    category: s.cat,
                    memberId: effectiveMember?.id,
                    memberName: effectiveMember?.name,
                  })
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-[11px] font-bold text-[var(--text-muted)] hover:border-emerald-400/50 hover:text-[var(--text)] transition"
              >
                <span>{s.cat.icon}</span>
                <span>{s.note}</span>
                <span className="text-emerald-400">${s.amount}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Today's Ledger & Income Feed */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold">今日收支明細</h3>
          <span className="text-xs text-[var(--text-muted)]">
            {metrics.todayEntries.length + metrics.todayIncomeEntries.length} 筆
          </span>
        </div>

        {metrics.todayEntries.length === 0 && metrics.todayIncomeEntries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50 py-10 text-center text-xs text-[var(--text-muted)]">
            今天還沒有記帳紀錄，試著在上方輸入「120 午餐」吧 ✨
          </div>
        ) : (
          <div className="space-y-2">
            {metrics.todayIncomeEntries.map((inc) => (
              <div
                key={inc.id}
                className="flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-lg">
                  {inc.catIcon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm truncate">{inc.note}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    收入 · {inc.catLabel} · {inc.member} · {inc.time}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-black text-emerald-400 flex items-center gap-0.5">
                    <ArrowDownLeft className="h-3.5 w-3.5" />+{formatCurrency(inc.amount)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteIncomeEntry(inc.id)}
                  className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}

            {metrics.todayEntries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 hover:border-[var(--border-strong)] transition"
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg"
                  style={{ backgroundColor: entry.catBg || 'rgba(148,163,184,0.14)' }}
                >
                  {entry.catIcon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm truncate">{entry.note}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {entry.catLabel} · {entry.member} · {entry.time}
                  </div>
                </div>
                <div className="text-sm font-black text-rose-400 flex items-center gap-0.5">
                  <ArrowUpRight className="h-3.5 w-3.5" />-{formatCurrency(entry.amount)}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditLedger(entry)}
                    className="rounded-xl p-2 text-sky-400 hover:bg-sky-500/15"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteLedgerEntry(entry.id)}
                    className="rounded-xl p-2 text-rose-400/80 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Income Modal */}
      <Modal open={incomeModalOpen} onClose={() => setIncomeModalOpen(false)} title="記錄一筆收入" maxWidth="sm">
        <form onSubmit={handleSaveIncome} className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {INCOME_CATEGORIES.map((c, idx) => (
              <button
                key={c.label}
                type="button"
                onClick={() => setIncomeCatIdx(idx)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-bold transition',
                  incomeCatIdx === idx
                    ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                    : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]'
                )}
              >
                {c.icon} {c.label}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">金額 *</label>
            <input
              type="number"
              required
              autoFocus
              value={incomeAmount}
              onChange={(e) => setIncomeAmount(e.target.value)}
              placeholder="輸入收入金額"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2.5 text-base font-black focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">備註</label>
            <input
              type="text"
              value={incomeNote}
              onChange={(e) => setIncomeNote(e.target.value)}
              placeholder="例如：12月薪資、獎金"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2 text-sm focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
          >
            儲存收入
          </button>
        </form>
      </Modal>

      {/* Edit Expense Modal */}
      <Modal
        open={Boolean(editingEntry)}
        onClose={() => setEditingEntry(null)}
        title="編輯支出紀錄"
        maxWidth="sm"
      >
        <form onSubmit={handleSaveEditLedger} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">金額</label>
              <input
                type="number"
                required
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">備註</label>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {expenseCategories.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => setEditCatLabel(c.label)}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-xs font-bold',
                  editCatLabel === c.label
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-400'
                    : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]'
                )}
              >
                {c.icon} {c.label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950"
          >
            <Check className="inline h-4 w-4 mr-1" /> 儲存修改
          </button>
        </form>
      </Modal>

      {/* Budget Settings Modal */}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="預算與自訂分類設定" maxWidth="md">
        <form onSubmit={handleSaveSettings} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">每月總預算 ($)</label>
              <input
                type="number"
                min={1000}
                value={draftMonthlyBudget}
                onChange={(e) => setDraftMonthlyBudget(parseInt(e.target.value, 10) || 0)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-black"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">發薪重置日 (1-28)</label>
              <input
                type="number"
                min={1}
                max={28}
                value={draftSalaryDay}
                onChange={(e) => setDraftSalaryDay(parseInt(e.target.value, 10) || 1)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-black"
              />
            </div>
          </div>

          {/* Fixed monthly bills */}
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="text-xs font-extrabold">每月固定支出（房租、訂閱等）</div>
            {draftFixed.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs"
              >
                <span>
                  每月 {f.day} 日 · <strong>{f.name}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-amber-400">{formatCurrency(f.amount)}</span>
                  <button
                    type="button"
                    onClick={() => setDraftFixed((prev) => prev.filter((x) => x.id !== f.id))}
                    className="text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            <div className="grid grid-cols-12 gap-1.5">
              <input
                type="text"
                placeholder="項目（如房租）"
                value={newFixedName}
                onChange={(e) => setNewFixedName(e.target.value)}
                className="col-span-5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                placeholder="金額"
                value={newFixedAmt}
                onChange={(e) => setNewFixedAmt(e.target.value)}
                className="col-span-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min={1}
                max={28}
                placeholder="日"
                value={newFixedDay}
                onChange={(e) => setNewFixedDay(e.target.value)}
                className="col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-xs text-center"
              />
              <button
                type="button"
                onClick={() => {
                  const amt = parseFloat(newFixedAmt);
                  if (!newFixedName.trim() || !amt) return;
                  setDraftFixed((prev) => [
                    ...prev,
                    {
                      id: `fx_${Date.now()}`,
                      name: newFixedName.trim(),
                      amount: amt,
                      day: Math.min(28, Math.max(1, parseInt(newFixedDay, 10) || 1)),
                      catLabel: '住',
                    },
                  ]);
                  setNewFixedName('');
                  setNewFixedAmt('');
                }}
                className="col-span-2 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Custom Expense Categories */}
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="text-xs font-extrabold">自訂消費分類（雲端同步）</div>
            <div className="flex flex-wrap gap-1.5">
              {customCategories.map((c) => (
                <span
                  key={c.id || c.label}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-bold"
                >
                  {c.icon} {c.label}
                  {c.id && (
                    <button
                      type="button"
                      onClick={() => deleteCustomCategory(c.id!)}
                      className="text-rose-400 hover:text-rose-300 ml-0.5"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatIcon}
                onChange={(e) => setNewCatIcon(e.target.value)}
                className="w-12 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1.5 text-center text-sm"
              />
              <input
                type="text"
                value={newCatLabel}
                onChange={(e) => setNewCatLabel(e.target.value)}
                placeholder="分類名稱（如：寵物、咖啡）"
                className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newCatLabel.trim()) return;
                  await addCustomCategory(newCatIcon, newCatLabel);
                  setNewCatLabel('');
                }}
                className="rounded-xl bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-400"
              >
                新增
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950"
          >
            儲存設定
          </button>
        </form>
      </Modal>
    </div>
  );
}
