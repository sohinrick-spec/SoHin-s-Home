'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { GYM_EX_BY_MUSCLE, GYM_MUSCLES } from '@/lib/constants';
import { gymUid } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import type { GymPlan, GymPlanExercise, GymTextItem, MuscleId } from '@/types/home';

interface GymPlanModalProps {
  open: boolean;
  onClose: () => void;
  editingPlan: GymPlan | null;
  onSave: (plan: GymPlan) => Promise<void>;
}

export function GymPlanModal({ open, onClose, editingPlan, onSave }: GymPlanModalProps) {
  const [name, setName] = useState('');
  const [tip, setTip] = useState('');
  const [cycleLen, setCycleLen] = useState(4);
  const [deloadWeek, setDeloadWeek] = useState(4);
  const [warmup, setWarmup] = useState<GymTextItem[]>([]);
  const [cooldown, setCooldown] = useState<GymTextItem[]>([]);
  const [exercises, setExercises] = useState<GymPlanExercise[]>([]);

  // Quick exercise builder
  const [exMuscle, setExMuscle] = useState<MuscleId>('chest');
  const [exName, setExName] = useState('');
  const [exSets, setExSets] = useState(4);
  const [exReps, setExReps] = useState('10-12');

  useEffect(() => {
    if (!open) return;
    if (editingPlan) {
      setName(editingPlan.name);
      setTip(editingPlan.tip || '');
      setCycleLen(editingPlan.cycleLen || 4);
      setDeloadWeek(editingPlan.deloadWeek || 4);
      setWarmup((editingPlan.warmup || []).map((w) => ({ ...w })));
      setCooldown((editingPlan.cooldown || []).map((c) => ({ ...c })));
      setExercises(editingPlan.exercises.map((e) => ({ ...e })));
    } else {
      setName('');
      setTip('');
      setCycleLen(4);
      setDeloadWeek(4);
      setWarmup([]);
      setCooldown([]);
      setExercises([]);
    }
    setExName('');
  }, [open, editingPlan]);

  const handleAddExercise = () => {
    const clean = exName.trim();
    if (!clean) return;
    setExercises((prev) => [
      ...prev,
      {
        id: gymUid(),
        name: clean,
        muscle: exMuscle,
        sets: Math.max(1, exSets),
        reps: exReps.trim() || '10-12',
        notes: '',
        supersetWith: null,
      },
    ]);
    setExName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || exercises.length === 0) return;
    const plan: GymPlan = {
      id: editingPlan?.id || gymUid(),
      name: name.trim(),
      tip: tip.trim(),
      cycleLen,
      deloadWeek,
      startDate: editingPlan?.startDate || Date.now(),
      warmup: warmup.filter((w) => w.text.trim()),
      cooldown: cooldown.filter((c) => c.text.trim()),
      exercises,
    };
    await onSave(plan);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingPlan ? '編輯訓練計劃' : '建立新訓練計劃'}
      subtitle="支援熱身、主訓練動作與冷卻伸展，建立後可一鍵分享給家庭成員"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">計劃名稱 *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：Day 1: Push 推日"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">重點提示</label>
            <input
              type="text"
              value={tip}
              onChange={(e) => setTip(e.target.value)}
              placeholder="例如：胸肩三頭漸進超負荷"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">週期長度（週）</label>
            <input
              type="number"
              min={1}
              max={12}
              value={cycleLen}
              onChange={(e) => setCycleLen(parseInt(e.target.value, 10) || 4)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-center"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">減量週（第幾週）</label>
            <input
              type="number"
              min={0}
              max={12}
              value={deloadWeek}
              onChange={(e) => setDeloadWeek(parseInt(e.target.value, 10) || 0)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-bold text-center"
            />
          </div>
        </div>

        {/* Warmup */}
        <div className="space-y-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-amber-400">🔥 熱身項目</span>
            <button
              type="button"
              onClick={() => setWarmup((prev) => [...prev, { text: '' }])}
              className="text-[11px] font-bold text-amber-400 hover:underline"
            >
              + 新增熱身
            </button>
          </div>
          {warmup.map((w, i) => (
            <div key={i} className="flex gap-1.5">
              <input
                type="text"
                value={w.text}
                onChange={(e) =>
                  setWarmup((prev) => prev.map((x, idx) => (idx === i ? { text: e.target.value } : x)))
                }
                placeholder="例如：跑步機快走 5 分鐘 / 彈力帶肩繞環"
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => setWarmup((prev) => prev.filter((_, idx) => idx !== i))}
                className="p-1.5 text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Exercises List */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold">🏋️ 主訓練動作（{exercises.length}）</div>
          {exercises.map((ex, i) => {
            const m = GYM_MUSCLES.find((x) => x.id === ex.muscle);
            return (
              <div
                key={ex.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: m?.color }} />
                  <span className="font-bold truncate">{ex.name}</span>
                  <span className="text-[var(--text-muted)] shrink-0">
                    {ex.sets} 組 × {ex.reps}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setExercises((prev) => prev.filter((_, idx) => idx !== i))}
                  className="text-rose-400 p-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}

          {/* Exercise Builder */}
          <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] p-3 space-y-2.5">
            <div className="flex flex-wrap gap-1">
              {GYM_MUSCLES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setExMuscle(m.id)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                    exMuscle === m.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[var(--surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
              {GYM_EX_BY_MUSCLE[exMuscle].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setExName(preset)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] hover:border-emerald-400 hover:text-[var(--text)]"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-12 gap-1.5">
              <input
                type="text"
                value={exName}
                onChange={(e) => setExName(e.target.value)}
                placeholder="動作名稱"
                className="col-span-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-semibold"
              />
              <input
                type="number"
                min={1}
                value={exSets}
                onChange={(e) => setExSets(parseInt(e.target.value, 10) || 3)}
                placeholder="組數"
                className="col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs text-center font-bold"
              />
              <input
                type="text"
                value={exReps}
                onChange={(e) => setExReps(e.target.value)}
                placeholder="次數"
                className="col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs text-center"
              />
              <button
                type="button"
                onClick={handleAddExercise}
                disabled={!exName.trim()}
                className="col-span-2 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs flex items-center justify-center disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Cooldown */}
        <div className="space-y-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-sky-400">❄️ 冷卻與伸展</span>
            <button
              type="button"
              onClick={() => setCooldown((prev) => [...prev, { text: '' }])}
              className="text-[11px] font-bold text-sky-400 hover:underline"
            >
              + 新增冷卻
            </button>
          </div>
          {cooldown.map((c, i) => (
            <div key={i} className="flex gap-1.5">
              <input
                type="text"
                value={c.text}
                onChange={(e) =>
                  setCooldown((prev) => prev.map((x, idx) => (idx === i ? { text: e.target.value } : x)))
                }
                placeholder="例如：滾筒放鬆 5 分鐘 / 靜態拉筋"
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => setCooldown((prev) => prev.filter((_, idx) => idx !== i))}
                className="p-1.5 text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] py-2.5 text-sm font-bold text-[var(--text-muted)]"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={!name.trim() || exercises.length === 0}
            className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-40"
          >
            儲存訓練計劃
          </button>
        </div>
      </form>
    </Modal>
  );
}
