'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  Cloud,
  CloudOff,
  Dumbbell,
  Home,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { cn, getExpiryInfo, getLocalDateString, isItemLowStock } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { MemberModal } from '@/components/layout/MemberModal';
import type { AppTab } from '@/types/home';

interface NavItem {
  id: AppTab;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: '庫存與採買', shortLabel: '庫存', subtitle: 'Bring! × AnyList', icon: Home },
  { id: 'chores', label: '家務與週期', shortLabel: '家務', subtitle: 'Sweepy × Todoist', icon: Sparkles },
  { id: 'budget', label: '每日記帳', shortLabel: '記帳', subtitle: 'Copilot Money', icon: Wallet },
  { id: 'monthly', label: '月度財務報表', shortLabel: '月報', subtitle: 'Cashflow & Charts', icon: BarChart3 },
  { id: 'gym', label: '健身訓練', shortLabel: 'Gym', subtitle: 'Hevy × Strong', icon: Dumbbell },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    dbStatus,
    currentMember,
    needsOnboarding,
    completeOnboarding,
    toasts,
    dismissToast,
    inventory,
    customShopping,
    chores,
    gymState,
  } = useHome();

  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [welcomeName, setWelcomeName] = useState('');

  // Dynamic sidebar & bottom-dock notification badges
  const badges = useMemo(() => {
    const lowStockCount = inventory.filter((i) => isItemLowStock(i)).length;
    const expiredOrSoon = inventory.filter((i) => {
      const st = getExpiryInfo(i.expiryDate).state;
      return st === 'expired' || st === 'soon';
    }).length;
    const shoppingTotal = lowStockCount + customShopping.length;
    const today = getLocalDateString();
    const pendingChores = chores.filter((c) => c.date === today && !c.completed).length;

    return {
      dashboard: shoppingTotal > 0 ? shoppingTotal : expiredOrSoon > 0 ? expiredOrSoon : 0,
      chores: pendingChores,
      gymActive: Boolean(gymState.activeWorkout),
    };
  }, [inventory, customShopping, chores, gymState.activeWorkout]);

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!welcomeName.trim()) return;
    await completeOnboarding(welcomeName);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col lg:flex-row transition-colors duration-200">
      {/* ═══ DESKTOP SIDEBAR RAIL (Copilot × Linear style) ═══ */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col border-r border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-xl sticky top-0 h-screen">
        {/* Brand Header */}
        <div className="px-5 pt-6 pb-5 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 font-black text-lg shadow-lg shadow-emerald-500/20">
              🏠
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight leading-tight">SoHin&apos;s Home</h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    dbStatus === 'online'
                      ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                      : dbStatus === 'connecting'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-rose-400'
                  )}
                />
                <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                  {dbStatus === 'online'
                    ? 'Firebase 雲端同步'
                    : dbStatus === 'connecting'
                    ? '連線中…'
                    : '離線本機模式'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const countBadge =
              item.id === 'dashboard'
                ? badges.dashboard
                : item.id === 'chores'
                ? badges.chores
                : 0;
            const isGymLive = item.id === 'gym' && badges.gymActive;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  'w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-all duration-150 group',
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] border border-transparent'
                )}
              >
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-xl transition-colors',
                    active
                      ? 'bg-[var(--accent)] text-slate-950'
                      : 'bg-[var(--surface-2)] text-[var(--text-muted)] group-hover:text-[var(--text)]'
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold leading-tight truncate">{item.label}</div>
                  <div className="text-[10px] opacity-65 truncate mt-0.5">{item.subtitle}</div>
                </div>
                {countBadge > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-400">
                    {countBadge}
                  </span>
                )}
                {isGymLive && (
                  <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-ping" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Controls: Theme + Family Switcher */}
        <div className="p-3.5 border-t border-[var(--border)] space-y-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-muted)] bg-[var(--surface-2)] hover:text-[var(--text)] hover:bg-[var(--surface-3)] transition-colors"
          >
            <span className="flex items-center gap-2">
              {theme === 'dark' ? <Moon className="h-3.5 w-3.5 text-sky-400" /> : <Sun className="h-3.5 w-3.5 text-amber-500" />}
              {theme === 'dark' ? '深色 OLED 模式' : '淺色日間模式'}
            </span>
            <span className="text-[10px] uppercase tracking-wider opacity-70">切換</span>
          </button>

          <button
            type="button"
            onClick={() => setMemberModalOpen(true)}
            className="w-full flex items-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-2.5 hover:border-[var(--border-strong)] transition-all"
          >
            <Avatar name={currentMember?.name} avatarUrl={currentMember?.avatarUrl} size="sm" />
            <div className="flex-1 text-left min-w-0">
              <div className="text-xs font-bold truncate">{currentMember?.name || '選擇成員'}</div>
              <div className="text-[10px] text-[var(--text-muted)]">點擊切換家庭成員</div>
            </div>
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          </button>
        </div>
      </aside>

      {/* ═══ MAIN CONTENT AREA ═══ */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-8">
        {/* Mobile Sticky Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-xl px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 text-sm font-black">
              🏠
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold tracking-tight truncate">SoHin&apos;s Home</div>
              <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                {dbStatus === 'online' ? (
                  <Cloud className="h-2.5 w-2.5 text-emerald-400" />
                ) : (
                  <CloudOff className="h-2.5 w-2.5 text-amber-400" />
                )}
                <span>{activeNavMeta.label}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="切換深淺主題"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-sky-500" />}
            </button>
            <button
              type="button"
              onClick={() => setMemberModalOpen(true)}
              className="flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] py-1 pl-1 pr-2.5 text-xs font-bold hover:bg-[var(--surface-3)]"
            >
              <Avatar name={currentMember?.name} avatarUrl={currentMember?.avatarUrl} size="xs" />
              <span className="max-w-[72px] truncate">{currentMember?.name || '我'}</span>
              <ChevronDown className="h-3 w-3 text-[var(--text-muted)]" />
            </button>
          </div>
        </header>

        {/* Main Scrollable Container */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 sm:px-6 lg:px-8 lg:pt-7">
          {children}
        </main>
      </div>

      {/* ═══ MOBILE FLOATING GLASSMORPHIC BOTTOM DOCK ═══ */}
      <nav className="fixed bottom-3 left-3 right-3 z-30 lg:hidden">
        <div className="mx-auto max-w-md flex items-center justify-around rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)]/90 backdrop-blur-2xl px-1.5 py-1.5 shadow-2xl shadow-black/40">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const countBadge =
              item.id === 'dashboard'
                ? badges.dashboard
                : item.id === 'chores'
                ? badges.chores
                : 0;
            const isGymLive = item.id === 'gym' && badges.gymActive;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  'relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-all',
                  active ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-muted)]'
                )}
              >
                <Icon className={cn('h-5 w-5 transition-transform', active && 'scale-105')} />
                <span className="text-[10px] font-bold">{item.shortLabel}</span>
                {countBadge > 0 && (
                  <span className="absolute top-0.5 right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-black text-slate-950">
                    {countBadge > 9 ? '9+' : countBadge}
                  </span>
                )}
                {isGymLive && (
                  <span className="absolute top-1 right-3 h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* ═══ FLOATING TOAST + UNDO STACK ═══ */}
      <div className="fixed bottom-22 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 flex-col gap-2 lg:bottom-6 lg:left-auto lg:right-6 lg:translate-x-0 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl backdrop-blur-xl animate-sheet-up',
              t.type === 'error'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
                : t.type === 'warning'
                ? 'border-amber-500/40 bg-amber-950/90 text-amber-100'
                : t.type === 'info'
                ? 'border-sky-500/40 bg-slate-900/95 text-sky-100'
                : 'border-emerald-500/40 bg-slate-900/95 text-emerald-100'
            )}
          >
            <span className="flex-1 text-xs sm:text-sm">{t.message}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {t.onUndo && (
                <button
                  type="button"
                  onClick={async () => {
                    await t.onUndo?.();
                    dismissToast(t.id);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/25"
                >
                  <RotateCcw className="h-3 w-3" /> {t.undoLabel || '復原'}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="rounded-lg p-1 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Member Modal */}
      <MemberModal open={memberModalOpen} onClose={() => setMemberModalOpen(false)} />

      {/* First-Time Onboarding Modal */}
      {needsOnboarding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <form
            onSubmit={handleOnboardingSubmit}
            className="w-full max-w-sm rounded-3xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 text-center shadow-2xl space-y-4"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-2xl shadow-lg">
              🏠
            </div>
            <div>
              <h2 className="text-xl font-extrabold">歡迎來到 SoHin&apos;s Home</h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                輸入你的名字，立即同步家庭庫存、家務、記帳與健身紀錄
              </p>
            </div>
            <input
              type="text"
              autoFocus
              value={welcomeName}
              onChange={(e) => setWelcomeName(e.target.value)}
              placeholder="你的名字（例如：Sohin）"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 py-3 text-center text-sm font-bold focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!welcomeName.trim()}
              className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition"
            >
              開始使用
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
