'use client';

import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { cn, formatCurrency } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';

const CHART_PALETTE = ['#34D399', '#38BDF8', '#FBBF24', '#FB7185', '#A78BFA', '#FB923C', '#22D3EE', '#F472B6'];

export function MonthlyTab() {
  const { ledger, income, members, budgetSettings, deleteLedgerEntry, showToast } = useHome();

  const [monthOffset, setMonthOffset] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const targetDate = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  }, [monthOffset]);

  const monthKey = useMemo(() => {
    const y = targetDate.getFullYear();
    const m = String(targetDate.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }, [targetDate]);

  const monthLabel = `${targetDate.getFullYear()} 年 ${targetDate.getMonth() + 1} 月`;

  const report = useMemo(() => {
    const monthExpenses = ledger
      .filter((e) => e.date?.startsWith(monthKey))
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
    const monthIncomes = income.filter((e) => e.date?.startsWith(monthKey));

    const totalExpense = monthExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const totalIncome = monthIncomes.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const netCashflow = totalIncome - totalExpense;
    const budgetRemaining = budgetSettings.monthlyBudget - totalExpense;

    const activeDays = new Set(monthExpenses.map((e) => e.date)).size;
    const avgPerDay = activeDays > 0 ? Math.round(totalExpense / activeDays) : 0;

    // Category aggregation
    const catMap = new Map<string, { name: string; icon: string; value: number; color: string }>();
    monthExpenses.forEach((e) => {
      const prev = catMap.get(e.catLabel);
      if (prev) prev.value += Number(e.amount) || 0;
      else {
        catMap.set(e.catLabel, {
          name: e.catLabel || '其他',
          icon: e.catIcon || '💳',
          value: Number(e.amount) || 0,
          color: e.catColor && !e.catColor.startsWith('var(') ? e.catColor : CHART_PALETTE[catMap.size % CHART_PALETTE.length],
        });
      }
    });
    const categories = [...catMap.values()].sort((a, b) => b.value - a.value);

    // Member aggregation
    const memMap = new Map<string, { name: string; value: number; count: number }>();
    monthExpenses.forEach((e) => {
      const key = e.member || '家庭成員';
      const prev = memMap.get(key);
      if (prev) {
        prev.value += Number(e.amount) || 0;
        prev.count += 1;
      } else {
        memMap.set(key, { name: key, value: Number(e.amount) || 0, count: 1 });
      }
    });
    const memberStats = [...memMap.values()].sort((a, b) => b.value - a.value);

    // Daily bar chart
    const daysInMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
    const dailyMap: Record<number, number> = {};
    monthExpenses.forEach((e) => {
      const dayNum = parseInt(e.date.slice(8, 10), 10);
      if (!Number.isNaN(dayNum)) dailyMap[dayNum] = (dailyMap[dayNum] || 0) + (Number(e.amount) || 0);
    });
    const dailySeries = Array.from({ length: daysInMonth }, (_, idx) => ({
      day: `${idx + 1}`,
      amount: dailyMap[idx + 1] || 0,
    }));
    const dailyBudgetTarget = Math.round(budgetSettings.monthlyBudget / daysInMonth);

    return {
      monthExpenses,
      totalExpense,
      totalIncome,
      netCashflow,
      budgetRemaining,
      activeDays,
      avgPerDay,
      categories,
      memberStats,
      dailySeries,
      dailyBudgetTarget,
    };
  }, [ledger, income, monthKey, budgetSettings.monthlyBudget, targetDate]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return report.monthExpenses;
    return report.monthExpenses.filter((e) =>
      `${e.note} ${e.catLabel} ${e.member} ${e.date}`.toLowerCase().includes(q)
    );
  }, [report.monthExpenses, searchQuery]);

  const handleExportCsv = async () => {
    try {
      const res = await fetch('/api/export/csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: `sohins-home-ledger-${monthKey}.csv`,
          headers: ['日期', '時間', '分類', '備註', '金額', '成員'],
          rows: report.monthExpenses.map((e) => [
            e.date,
            e.time,
            e.catLabel,
            e.note,
            e.amount,
            e.member,
          ]),
        }),
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sohins-home-ledger-${monthKey}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`已匯出 ${monthLabel} 記帳報表 CSV`);
    } catch {
      showToast('匯出失敗', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-6">
      {/* Header + Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/12 border border-violet-500/25 px-2.5 py-0.5 text-[11px] font-bold text-violet-400 mb-1.5">
            <BarChart3 className="h-3 w-3" /> Copilot Money 財務分析與現金流
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">月度財務報表</h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1">
            <button
              type="button"
              onClick={() => setMonthOffset((m) => m - 1)}
              className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2.5 text-xs font-extrabold">{monthLabel}</span>
            <button
              type="button"
              disabled={monthOffset >= 0}
              onClick={() => setMonthOffset((m) => Math.min(0, m + 1))}
              className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">月支出</div>
          <div className="mt-1 text-xl font-black text-rose-400">{formatCurrency(report.totalExpense)}</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">月收入</div>
          <div className="mt-1 text-xl font-black text-emerald-400">{formatCurrency(report.totalIncome)}</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">月淨現金流</div>
          <div className={cn('mt-1 text-xl font-black', report.netCashflow >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
            {report.netCashflow >= 0 ? '+' : ''}
            {formatCurrency(report.netCashflow)}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">預算剩餘</div>
          <div className={cn('mt-1 text-xl font-black', report.budgetRemaining >= 0 ? 'text-sky-400' : 'text-rose-400')}>
            {formatCurrency(report.budgetRemaining)}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="text-[11px] font-bold text-[var(--text-muted)]">日均支出 · {report.activeDays} 天</div>
          <div className="mt-1 text-xl font-black text-amber-400">{formatCurrency(report.avgPerDay)}</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Daily Spending Bar Chart */}
        <div className="lg:col-span-7 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">每日支出趨勢</h3>
            <span className="text-[11px] text-[var(--text-muted)]">
              虛線＝日預算目標 {formatCurrency(report.dailyBudgetTarget)}
            </span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.dailySeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12141A',
                    border: '1px solid #2A2F3D',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  formatter={(val: number) => [formatCurrency(val), '支出']}
                  labelFormatter={(l) => `${monthKey}-${String(l).padStart(2, '0')}`}
                />
                <ReferenceLine y={report.dailyBudgetTarget} stroke="#FBBF24" strokeDasharray="4 4" />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]} fill="#34D399" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Donut + Breakdown */}
        <div className="lg:col-span-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
          <h3 className="text-sm font-extrabold">消費類別佔比</h3>
          {report.categories.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[var(--text-muted)]">
              本月尚無支出資料
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3 items-center">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={report.categories}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={46}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {report.categories.map((c, idx) => (
                        <Cell key={c.name} fill={c.color || CHART_PALETTE[idx % CHART_PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#12141A',
                        border: '1px solid #2A2F3D',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                      formatter={(val: number) => [formatCurrency(val), '金額']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {report.categories.map((c, idx) => {
                  const pct = report.totalExpense > 0 ? Math.round((c.value / report.totalExpense) * 100) : 0;
                  return (
                    <div key={c.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5 font-bold">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: c.color || CHART_PALETTE[idx % CHART_PALETTE.length] }}
                        />
                        {c.icon} {c.name}
                      </span>
                      <span className="font-bold">
                        {formatCurrency(c.value)}{' '}
                        <span className="text-[10px] text-[var(--text-muted)]">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Family Member Spend Breakdown */}
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Users className="h-4 w-4 text-sky-400" /> 家庭成員消費分佈
        </div>
        {report.memberStats.length === 0 ? (
          <div className="text-xs text-[var(--text-muted)]">尚無成員消費紀錄</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {report.memberStats.map((ms) => {
              const member = members.find((m) => m.name === ms.name);
              const pct = report.totalExpense > 0 ? Math.round((ms.value / report.totalExpense) * 100) : 0;
              return (
                <div key={ms.name} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Avatar name={ms.name} avatarUrl={member?.avatarUrl} size="sm" />
                      <div>
                        <div className="text-xs font-extrabold">{ms.name}</div>
                        <div className="text-[10px] text-[var(--text-muted)]">{ms.count} 筆消費</div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-black text-[var(--text)]">{formatCurrency(ms.value)}</div>
                      <div className="text-[10px] text-sky-400 font-bold">{pct}%</div>
                    </div>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--surface-3)] overflow-hidden">
                    <div className="h-full rounded-full bg-sky-400" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* All Monthly Entries with Search */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold">本月完整消費明細（{filteredEntries.length} 筆）</h3>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋備註、分類、成員…"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-8 pr-3 py-1.5 text-xs focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          {filteredEntries.slice(0, 60).map((e) => (
            <div
              key={e.id}
              className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5"
            >
              <span className="text-lg">{e.catIcon}</span>
              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-bold truncate">{e.note}</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {e.date} {e.time} · {e.catLabel} · {e.member}
                </div>
              </div>
              <span className="text-sm font-black text-rose-400">-{formatCurrency(e.amount)}</span>
              <button
                type="button"
                onClick={() => deleteLedgerEntry(e.id)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
