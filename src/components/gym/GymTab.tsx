'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Award,
  Calendar,
  Check,
  Clock,
  Download,
  Dumbbell,
  Flame,
  Pencil,
  Play,
  Plus,
  Scale,
  Settings,
  Share2,
  SkipForward,
  Square,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { GYM_MUSCLES } from '@/lib/constants';
import {
  cn,
  getLocalDateString,
  getMuscleMeta,
  gymEpley1RM,
  gymFmtDuration,
  gymStartOfWeek,
  gymUid,
} from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { GymPlanModal } from '@/components/gym/GymPlanModal';
import type { GymCheckin, GymPlan, GymSharedTemplate, GymWorkout, MuscleId } from '@/types/home';

type GymView = 'today' | 'plans' | 'insights' | 'history';

function playTimerBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // ignore audio block
  }
}

export function GymTab() {
  const {
    currentMember,
    gymState,
    sharedGymTemplates,
    updateGymState,
    publishSharedGymTemplate,
    deleteSharedGymTemplate,
    showToast,
  } = useHome();

  const [view, setView] = useState<GymView>('today');
  const [planSubTab, setPlanSubTab] = useState<'my' | 'shared'>('my');

  // Active workout live clock & rest timer
  const [elapsedMs, setElapsedMs] = useState(0);
  const [restSeconds, setRestSeconds] = useState(0);
  const [restHint, setRestHint] = useState('');
  const restTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Modals
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<GymPlan | null>(null);

  const [checkinPlan, setCheckinPlan] = useState<GymPlan | null>(null);
  const [checkinSleep, setCheckinSleep] = useState<number>(4);
  const [checkinStress, setCheckinStress] = useState<number>(2);
  const [checkinWeight, setCheckinWeight] = useState('');

  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [newBodyWeight, setNewBodyWeight] = useState('');

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftRestTime, setDraftRestTime] = useState(gymState.settings.restTime);
  const [draftAutoTimer, setDraftAutoTimer] = useState(gymState.settings.autoTimer);
  const [draftSound, setDraftSound] = useState(gymState.settings.sound);
  const [draftShowCheckin, setDraftShowCheckin] = useState(gymState.settings.showCheckin);

  // Insights exercise selector
  const [selectedExName, setSelectedExName] = useState<string>('');

  // Live elapsed timer when workout active
  useEffect(() => {
    const startTime = gymState.activeWorkout?.startTime;
    if (!startTime) {
      setElapsedMs(0);
      return;
    }
    setElapsedMs(Date.now() - startTime);
    const id = setInterval(() => {
      setElapsedMs(Date.now() - startTime);
    }, 1000);
    return () => clearInterval(id);
  }, [gymState.activeWorkout?.startTime]);

  // Rest timer countdown
  const startRestTimer = (seconds: number, hint = '') => {
    if (restTimerRef.current) clearInterval(restTimerRef.current);
    setRestSeconds(seconds);
    setRestHint(hint);
    restTimerRef.current = setInterval(() => {
      setRestSeconds((prev) => {
        if (prev <= 1) {
          if (restTimerRef.current) clearInterval(restTimerRef.current);
          if (gymState.settings.sound) playTimerBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    return () => {
      if (restTimerRef.current) clearInterval(restTimerRef.current);
    };
  }, []);

  // Historical best 1RM & last session lookup for every exercise
  const exerciseHistoryMap = useMemo(() => {
    const best1RM: Record<string, number> = {};
    const lastSets: Record<string, { weight: number | string; reps: number | string }[]> = {};
    const sorted = [...gymState.workouts].sort((a, b) => (b.startTime || 0) - (a.startTime || 0));

    for (const w of sorted) {
      for (const ex of w.exercises || []) {
        const doneSets = (ex.sets || []).filter((s) => s.done);
        if (!lastSets[ex.name] && doneSets.length > 0) {
          lastSets[ex.name] = doneSets.map((s) => ({ weight: s.weight, reps: s.reps }));
        }
        for (const s of doneSets) {
          const est = gymEpley1RM(s.weight, s.reps);
          if (est > (best1RM[ex.name] || 0)) best1RM[ex.name] = est;
        }
      }
    }
    return { best1RM, lastSets };
  }, [gymState.workouts]);

  const beginWorkout = async (plan: GymPlan, checkin: GymCheckin | null) => {
    const workout: GymWorkout = {
      id: gymUid(),
      planId: plan.id,
      planName: plan.name,
      date: getLocalDateString(),
      startTime: Date.now(),
      checkin,
      warmupSets: (plan.warmup || []).map((w) => ({ text: w.text })),
      cooldownSets: (plan.cooldown || []).map((c) => ({ text: c.text })),
      exercises: plan.exercises.map((ex) => {
        const prevSets = exerciseHistoryMap.lastSets[ex.name] || [];
        return {
          id: gymUid(),
          name: ex.name,
          muscle: ex.muscle,
          targetReps: ex.reps,
          notes: ex.notes || '',
          supersetWith: ex.supersetWith || null,
          sets: Array.from({ length: ex.sets || 3 }, (_, idx) => ({
            weight: prevSets[idx]?.weight ?? '',
            reps: prevSets[idx]?.reps ?? '',
            done: false,
          })),
        };
      }),
    };

    await updateGymState((prev) => ({
      ...prev,
      activeWorkout: workout,
      bodyMetrics:
        checkin?.weight && checkin.weight > 0
          ? [...prev.bodyMetrics, { date: Date.now(), weight: checkin.weight }]
          : prev.bodyMetrics,
    }));
    setView('today');
    showToast(`開始訓練：${plan.name} 💪`);
  };

  const handleStartPlanClick = (plan: GymPlan) => {
    if (gymState.settings.showCheckin) {
      setCheckinPlan(plan);
      setCheckinWeight('');
    } else {
      beginWorkout(plan, null);
    }
  };

  const updateActiveSet = async (
    exIdx: number,
    setIdx: number,
    field: 'weight' | 'reps' | 'done',
    value: string | boolean
  ) => {
    const active = gymState.activeWorkout;
    if (!active) return;

    let justCompleted = false;
    let isPRHit = false;
    let nextHintText = '';

    const updatedExercises = active.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      return {
        ...ex,
        sets: ex.sets.map((s, j) => {
          if (j !== setIdx) return s;
          const next = { ...s, [field]: value };
          if (field === 'done' && value === true) {
            justCompleted = true;
            const est = gymEpley1RM(next.weight, next.reps);
            const prevBest = exerciseHistoryMap.best1RM[ex.name] || 0;
            if (est > 0 && prevBest > 0 && est > prevBest) {
              next.isPR = true;
              isPRHit = true;
            }
            nextHintText = `下一組：${ex.name} 第 ${Math.min(ex.sets.length, j + 2)} 組`;
          }
          return next;
        }),
      };
    });

    await updateGymState((prev) => ({
      ...prev,
      activeWorkout: prev.activeWorkout ? { ...prev.activeWorkout, exercises: updatedExercises } : null,
    }));

    if (isPRHit) {
      showToast('🏆 新個人紀錄 (PR)！太強了！');
    }
    if (justCompleted && gymState.settings.autoTimer) {
      startRestTimer(gymState.settings.restTime || 90, nextHintText);
    }
  };

  const addSetToActive = async (exIdx: number) => {
    await updateGymState((prev) => {
      if (!prev.activeWorkout) return prev;
      return {
        ...prev,
        activeWorkout: {
          ...prev.activeWorkout,
          exercises: prev.activeWorkout.exercises.map((ex, i) => {
            if (i !== exIdx) return ex;
            const last = ex.sets[ex.sets.length - 1];
            return {
              ...ex,
              sets: [...ex.sets, { weight: last?.weight ?? '', reps: last?.reps ?? '', done: false }],
            };
          }),
        },
      };
    });
  };

  const finishActiveWorkout = async () => {
    const active = gymState.activeWorkout;
    if (!active) return;
    const completed: GymWorkout = {
      ...active,
      endTime: Date.now(),
      duration: Date.now() - active.startTime,
    };
    await updateGymState((prev) => ({
      ...prev,
      workouts: [completed, ...prev.workouts],
      activeWorkout: null,
    }));
    setRestSeconds(0);
    if (restTimerRef.current) clearInterval(restTimerRef.current);
    showToast(`訓練完成！總時長 ${gymFmtDuration(completed.duration || 0)} 🎉`);
  };

  const cancelActiveWorkout = async () => {
    await updateGymState((prev) => ({ ...prev, activeWorkout: null }));
    setRestSeconds(0);
    showToast('已取消本次訓練', 'info');
  };

  const handleSavePlan = async (plan: GymPlan) => {
    await updateGymState((prev) => {
      const exists = prev.plans.some((p) => p.id === plan.id);
      return {
        ...prev,
        plans: exists ? prev.plans.map((p) => (p.id === plan.id ? plan : p)) : [...prev.plans, plan],
      };
    });
    showToast(`已儲存計劃「${plan.name}」`);
  };

  const handleImportSharedTemplate = async (tpl: GymSharedTemplate) => {
    const newPlan: GymPlan = {
      id: gymUid(),
      name: tpl.name,
      tip: tpl.tip || `匯入自 ${tpl.author || '家庭模板庫'}`,
      cycleLen: 4,
      deloadWeek: 4,
      startDate: Date.now(),
      warmup: tpl.warmup || [],
      cooldown: tpl.cooldown || [],
      exercises: (tpl.exercises || []).map((e) => ({ ...e, id: gymUid() })),
    };
    await updateGymState((prev) => ({ ...prev, plans: [...prev.plans, newPlan] }));
    setPlanSubTab('my');
    showToast(`已匯入計劃「${tpl.name}」`);
  };

  /* ═══ INSIGHTS DATA ═══ */
  const insights = useMemo(() => {
    const weekStart = gymStartOfWeek(Date.now());
    const weeklyMuscleSets: Record<MuscleId, number> = {
      chest: 0,
      back: 0,
      shoulders: 0,
      legs: 0,
      arms: 0,
      core: 0,
      cardio: 0,
    };

    const allExNames = new Set<string>();
    for (const w of gymState.workouts) {
      const isThisWeek = (w.startTime || 0) >= weekStart;
      for (const ex of w.exercises || []) {
        allExNames.add(ex.name);
        if (isThisWeek) {
          const doneCount = (ex.sets || []).filter((s) => s.done).length;
          weeklyMuscleSets[ex.muscle] = (weeklyMuscleSets[ex.muscle] || 0) + doneCount;
        }
      }
    }

    const exerciseNames = [...allExNames];
    const activeEx = selectedExName || exerciseNames[0] || '';
    const oneRmSeries = [...gymState.workouts]
      .sort((a, b) => (a.startTime || 0) - (b.startTime || 0))
      .map((w) => {
        const match = (w.exercises || []).find((e) => e.name === activeEx);
        if (!match) return null;
        const max1rm = Math.max(
          0,
          ...(match.sets || []).filter((s) => s.done).map((s) => gymEpley1RM(s.weight, s.reps))
        );
        if (!max1rm) return null;
        return { date: w.date.slice(5), e1rm: max1rm };
      })
      .filter(Boolean) as { date: string; e1rm: number }[];

    const weightSeries = [...gymState.bodyMetrics]
      .sort((a, b) => a.date - b.date)
      .slice(-20)
      .map((m) => ({
        date: getLocalDateString(new Date(m.date)).slice(5),
        weight: m.weight,
      }));

    return { weeklyMuscleSets, exerciseNames, activeEx, oneRmSeries, weightSeries };
  }, [gymState.workouts, gymState.bodyMetrics, selectedExName]);

  const activeWorkoutStats = useMemo(() => {
    const w = gymState.activeWorkout;
    if (!w) return { doneSets: 0, totalSets: 0, volume: 0 };
    let doneSets = 0;
    let totalSets = 0;
    let volume = 0;
    for (const ex of w.exercises) {
      for (const s of ex.sets) {
        totalSets += 1;
        if (s.done) {
          doneSets += 1;
          volume += (parseFloat(String(s.weight)) || 0) * (parseInt(String(s.reps), 10) || 0);
        }
      }
    }
    return { doneSets, totalSets, volume: Math.round(volume) };
  }, [gymState.activeWorkout]);

  const handleExportGymCsv = async () => {
    const rows: (string | number)[][] = [];
    for (const w of gymState.workouts) {
      for (const ex of w.exercises || []) {
        (ex.sets || []).forEach((s, idx) => {
          if (s.done) {
            rows.push([w.date, w.planName, ex.name, idx + 1, Number(s.weight) || 0, Number(s.reps) || 0, gymEpley1RM(s.weight, s.reps)]);
          }
        });
      }
    }
    const res = await fetch('/api/export/csv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: `sohins-home-gym-${currentMember?.name || 'member'}.csv`,
        headers: ['日期', '計劃', '動作', '組別', '重量(kg)', '次數', '預估1RM'],
        rows,
      }),
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sohins-home-gym.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已匯出健身訓練紀錄 CSV');
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 border border-rose-500/25 px-2.5 py-0.5 text-[11px] font-bold text-rose-400 mb-1.5">
            <Dumbbell className="h-3 w-3" /> Hevy × Strong 個人化健身追蹤
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">
            {currentMember?.name || '我'} 的健身訓練
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setWeightModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-sky-400 hover:border-sky-400/50 transition"
          >
            <Scale className="h-3.5 w-3.5" /> 記錄體重
          </button>
          <button
            type="button"
            onClick={() => {
              setDraftRestTime(gymState.settings.restTime);
              setDraftAutoTimer(gymState.settings.autoTimer);
              setDraftSound(gymState.settings.sound);
              setDraftShowCheckin(gymState.settings.showCheckin);
              setSettingsOpen(true);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Sub-navigation pills */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5">
        {(
          [
            { id: 'today', label: '今日訓練', icon: Flame },
            { id: 'plans', label: '計劃 / 模板', icon: Dumbbell },
            { id: 'insights', label: '數據洞察', icon: Activity },
            { id: 'history', label: '訓練紀錄', icon: Calendar },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition',
                active
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ═══ VIEW 1: TODAY / ACTIVE WORKOUT ═══ */}
      {view === 'today' && (
        <div className="space-y-4">
          {gymState.activeWorkout ? (
            /* ── ACTIVE WORKOUT SHEET (Hevy Style) ── */
            <div className="space-y-4">
              <div className="rounded-3xl border border-emerald-500/40 bg-gradient-to-br from-emerald-500/12 via-[var(--surface)] to-[var(--surface)] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-400">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" /> 訓練進行中
                    </span>
                    <h3 className="text-lg font-black mt-0.5">{gymState.activeWorkout.planName}</h3>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelActiveWorkout}
                      className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-400 hover:bg-rose-500 hover:text-white transition"
                    >
                      <Square className="inline h-3 w-3 mr-1" /> 放棄
                    </button>
                    <button
                      type="button"
                      onClick={finishActiveWorkout}
                      className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 hover:bg-emerald-400 transition"
                    >
                      <Check className="inline h-3.5 w-3.5 mr-1 stroke-[3]" /> 完成訓練
                    </button>
                  </div>
                </div>

                {/* Live telemetry bar */}
                <div className="mt-4 grid grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-[var(--surface-2)]/90 p-2.5 text-center">
                    <div className="text-[10px] font-bold text-[var(--text-muted)]">訓練時間</div>
                    <div className="text-sm sm:text-base font-black text-emerald-400">
                      {gymFmtDuration(elapsedMs)}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--surface-2)]/90 p-2.5 text-center">
                    <div className="text-[10px] font-bold text-[var(--text-muted)]">總訓練量</div>
                    <div className="text-sm sm:text-base font-black text-sky-400">
                      {activeWorkoutStats.volume.toLocaleString()} kg
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[var(--surface-2)]/90 p-2.5 text-center">
                    <div className="text-[10px] font-bold text-[var(--text-muted)]">已完成組數</div>
                    <div className="text-sm sm:text-base font-black text-amber-400">
                      {activeWorkoutStats.doneSets} / {activeWorkoutStats.totalSets}
                    </div>
                  </div>
                </div>
              </div>

              {/* Warmup Checklist */}
              {(gymState.activeWorkout.warmupSets || []).length > 0 && (
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/8 p-3.5 space-y-1.5">
                  <div className="text-xs font-extrabold text-amber-400">🔥 熱身準備</div>
                  {gymState.activeWorkout.warmupSets?.map((w, i) => (
                    <div key={i} className="text-xs text-[var(--text)]">
                      • {w.text}
                    </div>
                  ))}
                </div>
              )}

              {/* Exercise Cards */}
              <div className="space-y-3">
                {gymState.activeWorkout.exercises.map((ex, exIdx) => {
                  const muscle = getMuscleMeta(ex.muscle);
                  const prevSets = exerciseHistoryMap.lastSets[ex.name] || [];
                  return (
                    <div
                      key={ex.id}
                      className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: muscle.color }}
                          />
                          <h4 className="font-extrabold text-sm sm:text-base truncate">{ex.name}</h4>
                          <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                            {muscle.name}
                          </span>
                        </div>
                        {ex.targetReps && (
                          <span className="text-[11px] font-bold text-[var(--text-muted)]">
                            目標 {ex.targetReps} 下
                          </span>
                        )}
                      </div>

                      {/* Set rows */}
                      <div className="space-y-2">
                        <div className="grid grid-cols-12 gap-2 px-1 text-[10px] font-bold uppercase text-[var(--text-muted)]">
                          <span className="col-span-2">組</span>
                          <span className="col-span-3">上次</span>
                          <span className="col-span-3 text-center">重量 kg</span>
                          <span className="col-span-2 text-center">次數</span>
                          <span className="col-span-2 text-center">完成</span>
                        </div>

                        {ex.sets.map((s, setIdx) => {
                          const prev = prevSets[setIdx];
                          return (
                            <div
                              key={setIdx}
                              className={cn(
                                'grid grid-cols-12 items-center gap-2 rounded-xl px-1.5 py-1.5 transition',
                                s.done ? 'bg-emerald-500/12' : 'bg-[var(--surface-2)]/60'
                              )}
                            >
                              <div className="col-span-2 flex items-center gap-1 text-xs font-black">
                                <span>{setIdx + 1}</span>
                                {s.isPR && <Trophy className="h-3.5 w-3.5 text-amber-400" />}
                              </div>
                              <div className="col-span-3 text-[11px] text-[var(--text-muted)] truncate">
                                {prev ? `${prev.weight}×${prev.reps}` : '—'}
                              </div>
                              <input
                                type="number"
                                inputMode="decimal"
                                value={s.weight}
                                onChange={(e) => updateActiveSet(exIdx, setIdx, 'weight', e.target.value)}
                                placeholder="kg"
                                className="col-span-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 text-center text-xs font-extrabold focus:border-emerald-400 focus:outline-none"
                              />
                              <input
                                type="number"
                                inputMode="numeric"
                                value={s.reps}
                                onChange={(e) => updateActiveSet(exIdx, setIdx, 'reps', e.target.value)}
                                placeholder="次"
                                className="col-span-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 text-center text-xs font-extrabold focus:border-emerald-400 focus:outline-none"
                              />
                              <div className="col-span-2 flex justify-center">
                                <button
                                  type="button"
                                  onClick={() => updateActiveSet(exIdx, setIdx, 'done', !s.done)}
                                  className={cn(
                                    'flex h-8 w-8 items-center justify-center rounded-xl transition',
                                    s.done
                                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                                      : 'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-emerald-400'
                                  )}
                                >
                                  <Check className="h-4 w-4 stroke-[3]" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => addSetToActive(exIdx)}
                        className="w-full rounded-xl border border-dashed border-[var(--border-strong)] py-1.5 text-xs font-bold text-[var(--text-muted)] hover:border-emerald-400 hover:text-emerald-400 transition"
                      >
                        + 新增一組
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Cooldown Checklist */}
              {(gymState.activeWorkout.cooldownSets || []).length > 0 && (
                <div className="rounded-2xl border border-sky-500/25 bg-sky-500/8 p-3.5 space-y-1.5">
                  <div className="text-xs font-extrabold text-sky-400">❄️ 訓練後冷卻伸展</div>
                  {gymState.activeWorkout.cooldownSets?.map((c, i) => (
                    <div key={i} className="text-xs text-[var(--text)]">
                      • {c.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* ── PLAN PICKER TO START WORKOUT ── */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold">選擇今日訓練計劃</h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlan(null);
                    setPlanModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition"
                >
                  <Plus className="h-3.5 w-3.5" /> 新計劃
                </button>
              </div>

              {gymState.plans.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--border-strong)] py-12 text-center space-y-2">
                  <Dumbbell className="h-9 w-9 mx-auto text-[var(--text-muted)] opacity-40" />
                  <div className="text-sm font-bold">尚無訓練計劃</div>
                  <p className="text-xs text-[var(--text-muted)]">點擊右上角「新計劃」或到模板庫匯入家人分享的課表</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {gymState.plans.map((plan) => {
                    const totalSets = plan.exercises.reduce((s, e) => s + (e.sets || 0), 0);
                    return (
                      <div
                        key={plan.id}
                        className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-emerald-500/50 transition"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-extrabold text-base">{plan.name}</h4>
                              {plan.tip && (
                                <p className="text-xs text-[var(--text-muted)] mt-0.5">{plan.tip}</p>
                              )}
                            </div>
                            <span className="shrink-0 rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-muted)]">
                              {plan.exercises.length} 動作 · {totalSets} 組
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {plan.exercises.slice(0, 5).map((ex) => (
                              <span
                                key={ex.id}
                                className="rounded-lg bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]"
                              >
                                {ex.name}
                              </span>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleStartPlanClick(plan)}
                          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition"
                        >
                          <Play className="h-3.5 w-3.5 fill-current" /> 開始今日訓練
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ═══ VIEW 2: PLANS & SHARED TEMPLATES ═══ */}
      {view === 'plans' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] p-1">
              <button
                type="button"
                onClick={() => setPlanSubTab('my')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-bold',
                  planSubTab === 'my' ? 'bg-[var(--surface-3)] text-[var(--text)]' : 'text-[var(--text-muted)]'
                )}
              >
                我的課表 ({gymState.plans.length})
              </button>
              <button
                type="button"
                onClick={() => setPlanSubTab('shared')}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-bold',
                  planSubTab === 'shared' ? 'bg-[var(--surface-3)] text-[var(--text)]' : 'text-[var(--text-muted)]'
                )}
              >
                家庭共享模板 ({sharedGymTemplates.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingPlan(null);
                setPlanModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" /> 建立計劃
            </button>
          </div>

          {planSubTab === 'my' ? (
            <div className="space-y-3">
              {gymState.plans.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-extrabold text-sm">{plan.name}</div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5">
                      {plan.exercises.map((e) => e.name).join(' · ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        publishSharedGymTemplate({
                          id: `tpl_${plan.id}`,
                          name: plan.name,
                          tip: plan.tip,
                          exercises: plan.exercises,
                          warmup: plan.warmup,
                          cooldown: plan.cooldown,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-sky-500/15 px-2.5 py-1.5 text-xs font-bold text-sky-400 hover:bg-sky-500 hover:text-slate-950 transition"
                    >
                      <Share2 className="h-3.5 w-3.5" /> 分享模板
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlan(plan);
                        setPlanModalOpen(true);
                      }}
                      className="rounded-xl p-2 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateGymState((prev) => ({
                          ...prev,
                          plans: prev.plans.filter((p) => p.id !== plan.id),
                        }))
                      }
                      className="rounded-xl p-2 text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {sharedGymTemplates.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--border-strong)] py-10 text-center text-xs text-[var(--text-muted)]">
                  尚無共享模板，可在「我的課表」點「分享模板」同步給家人！
                </div>
              ) : (
                sharedGymTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-extrabold text-sm">
                        {tpl.name}{' '}
                        <span className="text-[11px] font-normal text-[var(--text-muted)]">
                          by {tpl.author || '家庭成員'}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)] mt-0.5">
                        {(tpl.exercises || []).map((e) => e.name).join(' · ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleImportSharedTemplate(tpl)}
                        className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950"
                      >
                        匯入課表
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSharedGymTemplate(tpl.id)}
                        className="rounded-xl p-2 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* ═══ VIEW 3: INSIGHTS & CHARTS ═══ */}
      {view === 'insights' && (
        <div className="space-y-5">
          {/* Weekly Muscle Volume Heatmap Bars */}
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold flex items-center gap-2">
                <Award className="h-4 w-4 text-emerald-400" /> 本週肌群訓練量（組數 vs 目標）
              </h3>
              <span className="text-[11px] text-[var(--text-muted)]">每週一重置</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {GYM_MUSCLES.map((m) => {
                const done = insights.weeklyMuscleSets[m.id] || 0;
                const goal = gymState.settings.volumeGoals?.[m.id] || 10;
                const pct = goal > 0 ? Math.min(100, Math.round((done / goal) * 100)) : 0;
                return (
                  <div key={m.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
                        {m.name}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        <strong className="text-[var(--text)]">{done}</strong> / {goal} 組
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--surface-3)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 1RM Progression & Body Weight Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold">預估 1RM 力量趨勢</h3>
                {insights.exerciseNames.length > 0 && (
                  <select
                    value={insights.activeEx}
                    onChange={(e) => setSelectedExName(e.target.value)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-bold"
                  >
                    {insights.exerciseNames.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {insights.oneRmSeries.length < 2 ? (
                <div className="h-48 flex items-center justify-center text-xs text-[var(--text-muted)]">
                  完成 2 次以上同一動作訓練即可顯示 1RM 進步曲線
                </div>
              ) : (
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={insights.oneRmSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                      <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} width={35} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#12141A', border: '1px solid #2A2F3D', borderRadius: 12, fontSize: 12 }}
                      />
                      <Line type="monotone" dataKey="e1rm" stroke="#34D399" strokeWidth={2.5} dot={{ r: 3.5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold">體重變化曲線 (kg)</h3>
                <button
                  type="button"
                  onClick={() => setWeightModalOpen(true)}
                  className="text-xs font-bold text-sky-400 hover:underline"
                >
                  + 記錄體重
                </button>
              </div>
              {insights.weightSeries.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-xs text-[var(--text-muted)]">
                  尚未記錄體重，點右上角「+ 記錄體重」
                </div>
              ) : (
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={insights.weightSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                      <YAxis domain={['dataMin - 2', 'dataMax + 2']} tick={{ fontSize: 10, fill: '#94A3B8' }} width={35} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#12141A', border: '1px solid #2A2F3D', borderRadius: 12, fontSize: 12 }}
                      />
                      <Line type="monotone" dataKey="weight" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 3.5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══ VIEW 4: WORKOUT HISTORY ═══ */}
      {view === 'history' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">歷史訓練紀錄（{gymState.workouts.length} 次）</h3>
            {gymState.workouts.length > 0 && (
              <button
                type="button"
                onClick={handleExportGymCsv}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                <Download className="h-3.5 w-3.5" /> 匯出 CSV
              </button>
            )}
          </div>

          {gymState.workouts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-strong)] py-12 text-center text-xs text-[var(--text-muted)]">
              完成第一次訓練後，紀錄會自動雲端同步並顯示在這裡
            </div>
          ) : (
            <div className="space-y-3">
              {gymState.workouts.slice(0, 30).map((w) => {
                const totalVol = (w.exercises || []).reduce(
                  (sum, ex) =>
                    sum +
                    (ex.sets || [])
                      .filter((s) => s.done)
                      .reduce((a, s) => a + (parseFloat(String(s.weight)) || 0) * (parseInt(String(s.reps), 10) || 0), 0),
                  0
                );
                return (
                  <div
                    key={w.id}
                    className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-sm">{w.planName}</div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] mt-0.5">
                          <span>📅 {w.date}</span>
                          {w.duration ? <span>⏱️ {gymFmtDuration(w.duration)}</span> : null}
                          <span>🏋️ {Math.round(totalVol).toLocaleString()} kg</span>
                          {w.checkin?.weight ? <span>⚖️ {w.checkin.weight}kg</span> : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateGymState((prev) => ({
                            ...prev,
                            workouts: prev.workouts.filter((x) => x.id !== w.id),
                          }))
                        }
                        className="rounded-xl p-1.5 text-rose-400/80 hover:bg-rose-500/15 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(w.exercises || []).map((ex) => {
                        const doneSets = (ex.sets || []).filter((s) => s.done);
                        const best = doneSets.reduce(
                          (max, s) => Math.max(max, parseFloat(String(s.weight)) || 0),
                          0
                        );
                        return (
                          <span
                            key={ex.id}
                            className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-semibold"
                          >
                            {ex.name} · {doneSets.length}組 {best > 0 ? `(最高 ${best}kg)` : ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ═══ FLOATING REST TIMER BAR (Hevy Style) ═══ */}
      {restSeconds > 0 && (
        <div className="fixed bottom-20 left-4 right-4 z-40 mx-auto max-w-md lg:bottom-6 lg:left-auto lg:right-6">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/50 bg-emerald-500 px-4 py-3 text-slate-950 shadow-2xl shadow-emerald-500/30">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider opacity-80">
                <Clock className="h-3 w-3" /> 休息倒數 {restHint ? `· ${restHint}` : ''}
              </div>
              <div className="text-2xl font-black tabular-nums leading-tight">
                {String(Math.floor(restSeconds / 60)).padStart(2, '0')}:
                {String(restSeconds % 60).padStart(2, '0')}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setRestSeconds((s) => Math.max(5, s - 15))}
                className="rounded-xl bg-black/15 px-2.5 py-1.5 text-xs font-extrabold hover:bg-black/25"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => setRestSeconds((s) => s + 15)}
                className="rounded-xl bg-black/15 px-2.5 py-1.5 text-xs font-extrabold hover:bg-black/25"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={() => {
                  if (restTimerRef.current) clearInterval(restTimerRef.current);
                  setRestSeconds(0);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-950 px-3 py-1.5 text-xs font-extrabold text-emerald-400"
              >
                <SkipForward className="h-3.5 w-3.5" /> 跳過
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Workout Check-in Modal */}
      <Modal
        open={Boolean(checkinPlan)}
        onClose={() => setCheckinPlan(null)}
        title={`訓前狀態檢核 · ${checkinPlan?.name || ''}`}
        subtitle="快速記錄今日狀態與體重，方便回顧訓練表現"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">
              昨晚睡眠品質：{checkinSleep} / 5
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCheckinSleep(n)}
                  className={cn(
                    'rounded-xl py-2 text-xs font-black',
                    checkinSleep === n
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[var(--surface-2)] text-[var(--text-muted)]'
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">
              今日疲勞 / 壓力：{checkinStress} / 5
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCheckinStress(n)}
                  className={cn(
                    'rounded-xl py-2 text-xs font-black',
                    checkinStress === n
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-[var(--surface-2)] text-[var(--text-muted)]'
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">今日體重 kg（選填）</label>
            <input
              type="number"
              step="0.1"
              value={checkinWeight}
              onChange={(e) => setCheckinWeight(e.target.value)}
              placeholder="例如：68.5"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2 text-sm font-bold"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                if (!checkinPlan) return;
                const p = checkinPlan;
                setCheckinPlan(null);
                beginWorkout(p, null);
              }}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] py-2.5 text-xs font-bold text-[var(--text-muted)]"
            >
              略過直接開始
            </button>
            <button
              type="button"
              onClick={() => {
                if (!checkinPlan) return;
                const p = checkinPlan;
                const w = parseFloat(checkinWeight) || null;
                setCheckinPlan(null);
                beginWorkout(p, { sleep: checkinSleep, stress: checkinStress, weight: w, soreness: [] });
              }}
              className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950"
            >
              開始訓練 💪
            </button>
          </div>
        </div>
      </Modal>

      {/* Body Weight Modal */}
      <Modal open={weightModalOpen} onClose={() => setWeightModalOpen(false)} title="記錄今日體重" maxWidth="sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const val = parseFloat(newBodyWeight);
            if (!val || val <= 0) return;
            await updateGymState((prev) => ({
              ...prev,
              bodyMetrics: [...prev.bodyMetrics, { date: Date.now(), weight: val }],
            }));
            setNewBodyWeight('');
            setWeightModalOpen(false);
            showToast(`已記錄體重 ${val} kg`);
          }}
          className="space-y-4"
        >
          <input
            type="number"
            step="0.1"
            required
            autoFocus
            value={newBodyWeight}
            onChange={(e) => setNewBodyWeight(e.target.value)}
            placeholder="輸入體重 (kg)"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 py-3 text-center text-xl font-black"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-extrabold text-slate-950"
          >
            儲存體重
          </button>
        </form>
      </Modal>

      {/* Gym Settings Modal */}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="健身偏好設定" maxWidth="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">預設組間休息（秒）</label>
            <input
              type="number"
              min={15}
              max={600}
              value={draftRestTime}
              onChange={(e) => setDraftRestTime(parseInt(e.target.value, 10) || 90)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-bold"
            />
          </div>
          {[
            { label: '完成每組自動啟動休息計時器', val: draftAutoTimer, set: setDraftAutoTimer },
            { label: '計時結束播放提示音', val: draftSound, set: setDraftSound },
            { label: '開始訓練前顯示狀態檢核', val: draftShowCheckin, set: setDraftShowCheckin },
          ].map((opt) => (
            <label key={opt.label} className="flex items-center justify-between text-xs font-bold cursor-pointer">
              <span>{opt.label}</span>
              <input
                type="checkbox"
                checked={opt.val}
                onChange={(e) => opt.set(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
          ))}
          <button
            type="button"
            onClick={async () => {
              await updateGymState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  restTime: draftRestTime,
                  autoTimer: draftAutoTimer,
                  sound: draftSound,
                  showCheckin: draftShowCheckin,
                },
              }));
              setSettingsOpen(false);
              showToast('健身設定已儲存');
            }}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950"
          >
            儲存設定
          </button>
        </div>
      </Modal>

      {/* Plan Editor Modal */}
      <GymPlanModal
        open={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        editingPlan={editingPlan}
        onSave={handleSavePlan}
      />
    </div>
  );
}
