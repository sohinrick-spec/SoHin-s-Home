'use client';

import React, { useEffect } from 'react';
import { HomeProvider, useHome } from '@/context/HomeContext';
import { AppShell } from '@/components/layout/AppShell';
import { InventoryTab } from '@/components/inventory/InventoryTab';
import { ChoresTab } from '@/components/chores/ChoresTab';
import { BudgetTab } from '@/components/budget/BudgetTab';
import { MonthlyTab } from '@/components/monthly/MonthlyTab';
import { GymTab } from '@/components/gym/GymTab';

function TabRouter() {
  const { activeTab, loading } = useHome();

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // ignore SW registration failure in dev
      });
    }
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-lg shadow-lg animate-bounce">
          🏠
        </div>
        <div className="text-sm font-bold text-[var(--text-muted)]">正在同步家庭雲端資料…</div>
      </div>
    );
  }

  return (
    <div key={activeTab} className="animate-fade-in">
      {activeTab === 'dashboard' && <InventoryTab />}
      {activeTab === 'chores' && <ChoresTab />}
      {activeTab === 'budget' && <BudgetTab />}
      {activeTab === 'monthly' && <MonthlyTab />}
      {activeTab === 'gym' && <GymTab />}
    </div>
  );
}

export function HomeApp() {
  return (
    <HomeProvider>
      <AppShell>
        <TabRouter />
      </AppShell>
    </HomeProvider>
  );
}
