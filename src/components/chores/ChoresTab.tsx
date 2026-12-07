'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Flame,
  Pencil,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { CHORE_PRESETS } from '@/lib/constants';
import { calculateNextDate, cn, daysUntilDate, getLocalDateString, unitLabel } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import type { RecurringTask, RecurringUnit } from '@/types/home';

export function ChoresTab() {
  const {
    chores,
    recurringTasks,
    members,
    addChores,
    toggleChore,
    deleteChore,
    saveRecurringTask,
    deleteRecurringTask,
    triggerRecurringTaskNow,
    completeRecurringTaskCycle,
  } = useHome();

  const [addChoreOpen, setAddChoreOpen] = useState(false);
  const [selectedPresets, setSelectedPresets] = useState<string[]>([]);
  const [customChore, setCustomChore] = useState('');

  // Recurring task modal state
  const [rtModalOpen, setRtModalOpen] = useState(false);
  const [editingRt, setEditingRt] = useState<RecurringTask | null>(null);
  const [rtName, setRtName] = useState('');
  const [rtInterval, setRtInterval] = useState(6);
  const [rtUnit, setRtUnit] = useState<RecurringUnit>('month');
  const [rtNextDate, setRtNextDate] = useState('');

  const today = getLocalDateString();
  const todayLabel = useMemo(() => {
    return new Date().toLocaleDateString('zh-TW', {
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    });
  }, []);

  const todayChores = useMemo(
    () => chores.filter((c) => c.date === today),
    [chores, today]
  );

  const completedToday = useMemo(
    () => todayChores.filter((c) => c.completed),
    [todayChores]
  );

  const progressPct =
    todayChores.length > 0 ? Math.round((completedToday.length / todayChores.length) * 100) : 100;

  // Family 14-day leaderboard (Sweepy gamification)
  const leaderboard = useMemo(() => {
    const map: Record<string, { name: string; count: number; points: number; todayCount: number }> = {};
    for (const m of members) {
      map[m.name] = { name: m.name, count: 0, points: 0, todayCount: 0 };
    }
    for (const c of chores) {
      if (!c.completed || !c.completedBy) continue;
      if (!map[c.completedBy]) {
        map[c.completedBy] = { name: c.completedBy, count: 0, points: 0, todayCount: 0 };
      }
      map[c.completedBy].count += 1;
      map[c.completedBy].points += c.points || 15;
      if (c.date === today) map[c.completedBy].todayCount += 1;
    }
    return Object.values(map).sort((a, b) => b.points - a.points);
  }, [chores, members, today]);

  // Sorted recurring tasks (most urgent first)
  const sortedRecurring = useMemo(() => {
    return [...recurringTasks].sort((a, b) => {
      const da = daysUntilDate(a.nextDate) ?? 9999;
      const db = daysUntilDate(b.nextDate) ?? 9999;
      return da - db;
    });
  }, [recurringTasks]);

  const handleSaveChores = async (e: React.FormEvent) => {
    e.preventDefault();
    const list = [...selectedPresets, ...(customChore.trim() ? [customChore.trim()] : [])];
    if (list.length === 0) return;
    await addChores(list);
    setSelectedPresets([]);
    setCustomChore('');
    setAddChoreOpen(false);
  };

  const openRtModal = (task: RecurringTask | null) => {
    setEditingRt(task);
    if (task) {
      setRtName(task.name);
      setRtInterval(task.interval);
      setRtUnit(task.unit);
      setRtNextDate(task.nextDate);
    } else {
      setRtName('');
      setRtInterval(6);
      setRtUnit('month');
      setRtNextDate(calculateNextDate(today, 6, 'month'));
    }
    setRtModalOpen(true);
  };

  const handleSaveRt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rtName.trim() || !rtNextDate) return;
    await saveRecurringTask(
      {
        name: rtName.trim(),
        interval: Math.max(1, rtInterval),
        unit: rtUnit,
        nextDate: rtNextDate,
      },
      editingRt?.id
    );
    setRtModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/12 border border-sky-500/25 px-2.5 py-0.5 text-[11px] font-bold text-sky-400 mb-1.5">
            <Sparkles className="h-3 w-3" /> Sweepy × Todoist 家務與週期維護
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">今日家務與週期任務</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{todayLabel}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openRtModal(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-sky-400 hover:border-sky-400/50 transition"
          >
            <Repeat className="h-3.5 w-3.5" /> 新增週期任務
          </button>
          <button
            type="button"
            onClick={() => setAddChoreOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition"
          >
            <Plus className="h-4 w-4" /> 新增今日家務
          </button>
        </div>
      </div>

      {/* Hero Progress + Family Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-3xl border border-[var(--border)] bg-gradient-to-br from-[var(--surface)] via-[var(--surface)] to-emerald-500/8 p-5 flex items-center justify-between gap-5">
          <div className="space-y-2 flex-1">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              今日居家整潔度
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-emerald-400">{progressPct}%</span>
              <span className="text-xs font-bold text-[var(--text-muted)]">
                已完成 {completedToday.length} / {todayChores.length} 項
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[var(--surface-3)] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              {todayChores.length === 0
                ? '今天還沒有安排家務，點「新增今日家務」或下方快速排程'
                : completedToday.length === todayChores.length
                ? '✨ 今日所有家務都完成了，家裡閃閃發亮！'
                : `還差 ${todayChores.length - completedToday.length} 項就能達成今日 100% 整潔！`}
            </p>
          </div>

          <div className="hidden sm:flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 className="h-9 w-9" />
          </div>
        </div>

        {/* 14-day Leaderboard */}
        <div className="lg:col-span-5 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-extrabold">
              <Trophy className="h-4 w-4 text-amber-400" /> 近 14 天家務貢獻榜
            </div>
            <span className="text-[10px] font-bold text-[var(--text-muted)]">每項 +15 pt</span>
          </div>

          {leaderboard.length === 0 ? (
            <div className="text-xs text-[var(--text-muted)] py-4 text-center">完成家務即可累積貢獻積分</div>
          ) : (
            <div className="space-y-2">
              {leaderboard.slice(0, 4).map((entry, i) => {
                const member = members.find((m) => m.name === entry.name);
                return (
                  <div
                    key={entry.name}
                    className="flex items-center gap-2.5 rounded-xl bg-[var(--surface-2)] px-3 py-2"
                  >
                    <span className="w-4 text-center text-xs font-black text-amber-400">
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`}
                    </span>
                    <Avatar name={entry.name} avatarUrl={member?.avatarUrl} size="xs" />
                    <span className="flex-1 text-xs font-bold truncate">{entry.name}</span>
                    <span className="text-[11px] text-[var(--text-muted)]">{entry.count} 次</span>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-extrabold text-amber-400">
                      <Flame className="h-3 w-3" /> {entry.points}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Main 2-Column Content: Today's Chores + Recurring Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Today's Chores */}
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">今日待辦家務</h3>
            <span className="text-xs text-[var(--text-muted)]">{todayChores.length} 項</span>
          </div>

          {todayChores.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50 p-6 text-center space-y-3">
              <div className="text-sm font-bold">快速加入今日常見家務</div>
              <div className="flex flex-wrap justify-center gap-2">
                {CHORE_PRESETS.slice(0, 6).map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => addChores([`${p.emoji} ${p.name}`])}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold hover:border-emerald-400 hover:text-emerald-400 transition"
                  >
                    <span>{p.emoji}</span>
                    <span>{p.name}</span>
                    <Plus className="h-3 w-3 opacity-60" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {todayChores.map((chore) => (
                <div
                  key={chore.id}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border p-3.5 transition-all',
                    chore.completed
                      ? 'border-emerald-500/30 bg-emerald-500/8 opacity-80'
                      : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggleChore(chore.id)}
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 transition-all',
                      chore.completed
                        ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                        : 'border-[var(--border-strong)] bg-[var(--surface-2)] hover:border-emerald-400'
                    )}
                  >
                    {chore.completed && <Check className="h-4 w-4 stroke-[3]" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        'text-sm font-bold',
                        chore.completed && 'line-through text-[var(--text-muted)]'
                      )}
                    >
                      {chore.title}
                    </div>
                    {chore.completed && (
                      <div className="text-[11px] text-emerald-400 mt-0.5">
                        ✓ {chore.completedBy} 完成於 {chore.completedAt}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteChore(chore.id)}
                    className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-rose-500/15 hover:text-rose-400 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recurring Maintenance Tasks */}
        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold flex items-center gap-1.5">
              <CalendarClock className="h-4 w-4 text-sky-400" /> 週期性居家維護
            </h3>
            <span className="text-xs text-[var(--text-muted)]">{sortedRecurring.length} 項</span>
          </div>

          {sortedRecurring.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50 p-8 text-center space-y-2">
              <Repeat className="h-8 w-8 mx-auto text-sky-400/50" />
              <div className="text-sm font-bold">尚未設定週期性維護</div>
              <p className="text-xs text-[var(--text-muted)]">
                例如：每 6 個月更換淨水器濾網、每 2 週清洗冷氣濾網、每週更換床單
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {sortedRecurring.map((task) => {
                const daysLeft = daysUntilDate(task.nextDate);
                const overdue = daysLeft !== null && daysLeft < 0;
                const dueSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;

                return (
                  <div
                    key={task.id}
                    className={cn(
                      'rounded-2xl border p-3.5 space-y-2.5 transition',
                      overdue
                        ? 'border-rose-500/45 bg-rose-500/8'
                        : dueSoon
                        ? 'border-amber-500/40 bg-amber-500/8'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm truncate">{task.name}</div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-[var(--text-muted)]">
                          <span>
                            每 {task.interval} {unitLabel(task.unit)}
                          </span>
                          <span>·</span>
                          <span>下次：{task.nextDate}</span>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold',
                          overdue
                            ? 'bg-rose-500/20 text-rose-400'
                            : dueSoon
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-sky-500/15 text-sky-400'
                        )}
                      >
                        {daysLeft === null
                          ? '未排期'
                          : overdue
                          ? `逾期 ${Math.abs(daysLeft)} 天`
                          : daysLeft === 0
                          ? '今天到期'
                          : `剩 ${daysLeft} 天`}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 pt-1 border-t border-[var(--border)]/60">
                      <button
                        type="button"
                        onClick={() => completeRecurringTaskCycle(task.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-500/15 py-1.5 text-[11px] font-bold text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition"
                      >
                        <Check className="h-3.5 w-3.5" /> 標記完成
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerRecurringTaskNow(task.id)}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-400 hover:bg-sky-500 hover:text-slate-950 transition"
                      >
                        <Play className="h-3 w-3" /> 加入今日家務
                      </button>
                      <button
                        type="button"
                        onClick={() => openRtModal(task)}
                        className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRecurringTask(task.id)}
                        className="rounded-xl p-1.5 text-rose-400/80 hover:bg-rose-500/15 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Add Today's Chore Modal */}
      <Modal
        open={addChoreOpen}
        onClose={() => setAddChoreOpen(false)}
        title="新增今日家務"
        subtitle="可多選常見家務或自行輸入"
        maxWidth="md"
      >
        <form onSubmit={handleSaveChores} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {CHORE_PRESETS.map((p) => {
              const label = `${p.emoji} ${p.name}`;
              const active = selectedPresets.includes(label);
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() =>
                    setSelectedPresets((prev) =>
                      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
                    )
                  }
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-bold transition',
                    active
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                      : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">自訂家務項目</label>
            <input
              type="text"
              value={customChore}
              onChange={(e) => setCustomChore(e.target.value)}
              placeholder="例如：幫植物澆水、整理陽台"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAddChoreOpen(false)}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] py-2.5 text-sm font-bold text-[var(--text-muted)]"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={selectedPresets.length === 0 && !customChore.trim()}
              className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-40"
            >
              加入今日清單
            </button>
          </div>
        </form>
      </Modal>

      {/* Recurring Task Modal */}
      <Modal
        open={rtModalOpen}
        onClose={() => setRtModalOpen(false)}
        title={editingRt ? '編輯週期性任務' : '新增週期性任務'}
        subtitle="定期提醒家務維護，完成後自動推算下一次日期"
        maxWidth="sm"
      >
        <form onSubmit={handleSaveRt} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">任務名稱 *</label>
            <input
              type="text"
              required
              value={rtName}
              onChange={(e) => setRtName(e.target.value)}
              placeholder="例如：更換淨水器濾網"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm font-semibold focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { label: '每週', i: 1, u: 'week' as RecurringUnit },
              { label: '每月', i: 1, u: 'month' as RecurringUnit },
              { label: '每3個月', i: 3, u: 'month' as RecurringUnit },
              { label: '每半年', i: 6, u: 'month' as RecurringUnit },
              { label: '每年', i: 1, u: 'year' as RecurringUnit },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setRtInterval(q.i);
                  setRtUnit(q.u);
                  setRtNextDate(calculateNextDate(today, q.i, q.u));
                }}
                className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)] hover:bg-sky-500/20 hover:text-sky-400"
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">每隔</label>
              <input
                type="number"
                min={1}
                value={rtInterval}
                onChange={(e) => setRtInterval(parseInt(e.target.value, 10) || 1)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-bold text-center"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">單位</label>
              <select
                value={rtUnit}
                onChange={(e) => setRtUnit(e.target.value as RecurringUnit)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-bold"
              >
                <option value="day">天</option>
                <option value="week">週</option>
                <option value="month">個月</option>
                <option value="year">年</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">下次執行日期</label>
            <input
              type="date"
              required
              value={rtNextDate}
              onChange={(e) => setRtNextDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-semibold"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setRtModalOpen(false)}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] py-2.5 text-sm font-bold text-[var(--text-muted)]"
            >
              取消
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-sky-500 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-sky-400"
            >
              儲存週期任務
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
