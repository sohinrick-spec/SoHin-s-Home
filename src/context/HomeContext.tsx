'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFirebaseServices } from '@/lib/firebase';
import {
  BASE_EXPENSE_CATEGORIES,
  CUSTOM_CAT_COLORS,
  CUSTOM_ROOM_COLORS,
  DEFAULT_GYM_SETTINGS,
  DEFAULT_ROOMS,
  RESTOCK_CHORE_TITLE,
  createDefaultGymPlans,
} from '@/lib/constants';
import {
  calculateNextDate,
  getLocalDateString,
  gymUid,
  resizeImageToBlob,
} from '@/lib/utils';
import type {
  AppTab,
  BudgetSettings,
  ChoreItem,
  CustomShoppingItem,
  DbStatus,
  ExpenseCategory,
  FamilyMember,
  GymSharedTemplate,
  GymState,
  IncomeEntry,
  InventoryItem,
  LedgerEntry,
  NonCountableStatus,
  RecurringTask,
  RoomCategory,
  ThemeMode,
  ToastMessage,
} from '@/types/home';

const LS_PREFIX = 'hsa_budget_';

function lsGet<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

const DEFAULT_BUDGET_SETTINGS: BudgetSettings = {
  monthlyBudget: 15000,
  salaryDay: 1,
  fixedExpenses: [],
};

const DEFAULT_GYM_STATE: GymState = {
  plans: [],
  workouts: [],
  templates: [],
  bodyMetrics: [],
  activeWorkout: null,
  pendingPlanId: null,
  settings: DEFAULT_GYM_SETTINGS,
};

interface HomeContextValue {
  // Navigation & UI
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  dbStatus: DbStatus;
  loading: boolean;
  toasts: ToastMessage[];
  showToast: (
    message: string,
    type?: ToastMessage['type'],
    undo?: { label: string; onUndo: () => Promise<void> | void }
  ) => void;
  dismissToast: (id: string) => void;

  // Members & Auth
  members: FamilyMember[];
  currentMemberId: string;
  currentMember: FamilyMember | null;
  needsOnboarding: boolean;
  completeOnboarding: (name: string) => Promise<void>;
  switchMember: (memberId: string, pin?: string) => Promise<{ ok: boolean; error?: string }>;
  addMember: (name: string, emoji?: string) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  updateMemberAvatar: (memberId: string, avatarUrl: string) => Promise<void>;
  uploadMemberAvatarFile: (memberId: string, file: File) => Promise<string | null>;
  setMemberPin: (memberId: string, pin: string | null) => Promise<boolean>;

  // Rooms & Inventory & Shopping
  rooms: RoomCategory[];
  addCustomRoom: (label: string, icon?: string) => RoomCategory;
  renameCustomRoom: (roomId: string, newLabel: string) => Promise<void>;
  deleteCustomRoom: (roomId: string) => Promise<void>;
  inventory: InventoryItem[];
  customShopping: CustomShoppingItem[];
  saveInventoryItem: (data: Omit<InventoryItem, 'id'>, editId?: string) => Promise<void>;
  updateInventoryQty: (id: string, delta: number) => Promise<void>;
  cycleInventoryStatus: (id: string) => Promise<void>;
  toggleInventoryBought: (id: string) => Promise<void>;
  reorderInventoryItem: (id: string, direction: 'up' | 'down', visibleIds: string[]) => Promise<void>;
  deleteInventoryItem: (id: string) => Promise<void>;
  restockInventoryItems: (
    ids: string[],
    options?: { expenseAmount?: number; expenseNote?: string; addQty?: number }
  ) => Promise<void>;
  addCustomShopItem: (item: { name: string; note?: string; qty?: string; roomId?: string; estimatedPrice?: number }) => Promise<void>;
  toggleCustomShopBought: (id: string) => Promise<void>;
  completeCustomShopItem: (id: string, expenseAmount?: number, note?: string) => Promise<void>;
  deleteCustomShopItem: (id: string) => Promise<void>;

  // Chores & Recurring
  chores: ChoreItem[];
  recurringTasks: RecurringTask[];
  addChores: (titles: string[]) => Promise<void>;
  toggleChore: (id: string) => Promise<void>;
  deleteChore: (id: string) => Promise<void>;
  saveRecurringTask: (data: Omit<RecurringTask, 'id'>, editId?: string) => Promise<void>;
  deleteRecurringTask: (id: string) => Promise<void>;
  triggerRecurringTaskNow: (id: string) => Promise<void>;
  completeRecurringTaskCycle: (id: string) => Promise<void>;

  // Budget & Monthly
  ledger: LedgerEntry[];
  income: IncomeEntry[];
  expenseCategories: ExpenseCategory[];
  customCategories: ExpenseCategory[];
  budgetSettings: BudgetSettings;
  saveBudgetSettings: (settings: BudgetSettings) => void;
  addLedgerEntry: (entry: {
    amount: number;
    note: string;
    category: ExpenseCategory;
    memberId?: string;
    memberName?: string;
    date?: string;
    fixed?: boolean;
  }) => Promise<void>;
  updateLedgerEntry: (
    id: string,
    updates: Partial<LedgerEntry>
  ) => Promise<void>;
  deleteLedgerEntry: (id: string) => Promise<void>;
  addIncomeEntry: (entry: {
    amount: number;
    note: string;
    catIcon: string;
    catLabel: string;
    date?: string;
  }) => Promise<void>;
  updateIncomeEntry: (id: string, updates: Partial<IncomeEntry>) => Promise<void>;
  deleteIncomeEntry: (id: string) => Promise<void>;
  addCustomCategory: (icon: string, label: string) => Promise<void>;
  deleteCustomCategory: (id: string) => Promise<void>;

  // Gym
  gymState: GymState;
  sharedGymTemplates: GymSharedTemplate[];
  updateGymState: (updater: (prev: GymState) => GymState) => Promise<void>;
  publishSharedGymTemplate: (tpl: GymSharedTemplate) => Promise<void>;
  deleteSharedGymTemplate: (id: string) => Promise<void>;
}

const HomeContext = createContext<HomeContextValue | null>(null);

export function HomeProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [dbStatus, setDbStatus] = useState<DbStatus>('connecting');
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [currentMemberId, setCurrentMemberId] = useState<string>('');
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const [customRooms, setCustomRooms] = useState<RoomCategory[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [customShopping, setCustomShopping] = useState<CustomShoppingItem[]>([]);
  const [chores, setChores] = useState<ChoreItem[]>([]);
  const [recurringTasks, setRecurringTasks] = useState<RecurringTask[]>([]);

  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [income, setIncome] = useState<IncomeEntry[]>([]);
  const [customCategories, setCustomCategories] = useState<ExpenseCategory[]>([]);
  const [budgetSettings, setBudgetSettings] = useState<BudgetSettings>(DEFAULT_BUDGET_SETTINGS);

  const [gymState, setGymState] = useState<GymState>(DEFAULT_GYM_STATE);
  const [sharedGymTemplates, setSharedGymTemplates] = useState<GymSharedTemplate[]>([]);

  const gymStateRef = useRef<GymState>(gymState);
  gymStateRef.current = gymState;

  const isFirebaseOk = dbStatus === 'online';

  // Toast helper
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      type: ToastMessage['type'] = 'success',
      undo?: { label: string; onUndo: () => Promise<void> | void }
    ) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, message, type, undoLabel: undo?.label, onUndo: undo?.onUndo },
      ]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, undo ? 5500 : 3200);
    },
    []
  );

  // Theme initialization & persistence
  useEffect(() => {
    const savedTheme = (localStorage.getItem('sohin_theme') as ThemeMode) || 'dark';
    setTheme(savedTheme);
    document.documentElement.dataset.theme = savedTheme;
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      localStorage.setItem('sohin_theme', next);
      document.documentElement.dataset.theme = next;
      document.documentElement.classList.toggle('dark', next === 'dark');
      return next;
    });
  }, []);

  // Load local caches immediately for snappy first paint
  useEffect(() => {
    const savedId = localStorage.getItem('hsa_member_id') || '';
    const savedName = localStorage.getItem('hsa_member_name') || '';

    if (savedId && savedName) {
      setCurrentMemberId(savedId);
      setNeedsOnboarding(false);
    } else {
      const cachedMembers = lsGet<FamilyMember[]>('members_cache', []);
      if (cachedMembers.length > 0) {
        setCurrentMemberId(cachedMembers[0].id);
        localStorage.setItem('hsa_member_id', cachedMembers[0].id);
        localStorage.setItem('hsa_member_name', cachedMembers[0].name);
      } else {
        setNeedsOnboarding(true);
      }
    }

    setMembers(lsGet<FamilyMember[]>('members_cache', []));
    setCustomRooms(lsGet<RoomCategory[]>('custom_rooms', []));
    setInventory(lsGet<InventoryItem[]>('inventory_cache', []));
    setCustomShopping(lsGet<CustomShoppingItem[]>('custom_shopping_cache', []));
    setChores(lsGet<ChoreItem[]>('chores_cache', []));
    setRecurringTasks(lsGet<RecurringTask[]>('recurring_tasks_cache', []));
    setLedger(lsGet<LedgerEntry[]>('fb_ledger_cache', lsGet<LedgerEntry[]>('ledger', [])));
    setIncome(lsGet<IncomeEntry[]>('fb_income_cache', lsGet<IncomeEntry[]>('income_ledger', [])));
    setCustomCategories(lsGet<ExpenseCategory[]>('custom_categories', []));
    setBudgetSettings(lsGet<BudgetSettings>('settings', DEFAULT_BUDGET_SETTINGS));
  }, []);

  // Subscribe to all Firestore collections
  useEffect(() => {
    const { db } = getFirebaseServices();
    if (!db) {
      setDbStatus('offline');
      setLoading(false);
      return;
    }

    const unsubs: (() => void)[] = [];
    let resolved = false;
    const markReady = () => {
      if (!resolved) {
        resolved = true;
        setLoading(false);
      }
    };

    const timeout = setTimeout(() => {
      markReady();
    }, 3500);

    // 1. Members
    unsubs.push(
      onSnapshot(
        collection(db, 'members'),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FamilyMember, 'id'>) }));
          if (list.length > 0) {
            setMembers(list);
            lsSet('members_cache', list);
            const savedId = localStorage.getItem('hsa_member_id');
            if (!savedId) {
              setCurrentMemberId(list[0].id);
              localStorage.setItem('hsa_member_id', list[0].id);
              localStorage.setItem('hsa_member_name', list[0].name);
              setNeedsOnboarding(false);
            }
          }
          setDbStatus('online');
        },
        (err) => {
          console.warn('members listener error:', err);
          setDbStatus('offline');
        }
      )
    );

    // 2. Inventory
    unsubs.push(
      onSnapshot(
        collection(db, 'inventory'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<InventoryItem, 'id'>),
          }));
          setInventory(list);
          lsSet('inventory_cache', list);
          setDbStatus('online');
          markReady();
        },
        (err) => {
          console.warn('inventory listener error:', err);
          setDbStatus('offline');
          markReady();
        }
      )
    );

    // 3. Custom shopping
    unsubs.push(
      onSnapshot(
        collection(db, 'custom_shopping'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CustomShoppingItem, 'id'>),
          }));
          setCustomShopping(list);
          lsSet('custom_shopping_cache', list);
        },
        (err) => console.warn('custom_shopping listener error:', err)
      )
    );

    // 4. Chores (last 14 days for streaks & leaderboard)
    const fourteenDaysAgo = (() => {
      const d = new Date();
      d.setDate(d.getDate() - 14);
      return getLocalDateString(d);
    })();
    unsubs.push(
      onSnapshot(
        query(collection(db, 'chores'), where('date', '>=', fourteenDaysAgo)),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChoreItem, 'id'>),
          }));
          setChores(list);
          lsSet('chores_cache', list);
        },
        (err) => console.warn('chores listener error:', err)
      )
    );

    // 5. Recurring tasks
    unsubs.push(
      onSnapshot(
        collection(db, 'recurring_tasks'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<RecurringTask, 'id'>),
          }));
          setRecurringTasks(list);
          lsSet('recurring_tasks_cache', list);
        },
        (err) => console.warn('recurring_tasks listener error:', err)
      )
    );

    // 6. Ledger (last 12 months so monthly report navigation works seamlessly)
    const yearAgo = (() => {
      const d = new Date();
      d.setMonth(d.getMonth() - 11, 1);
      return getLocalDateString(d);
    })();
    unsubs.push(
      onSnapshot(
        query(collection(db, 'ledger'), where('date', '>=', yearAgo)),
        (snap) => {
          const list = snap.docs.map((d) => {
            const raw = d.data() as Omit<LedgerEntry, 'fbDocId'>;
            return { ...raw, id: raw.id || d.id, fbDocId: d.id };
          });
          setLedger(list);
          lsSet('fb_ledger_cache', list);
        },
        (err) => console.warn('ledger listener error:', err)
      )
    );

    // 7. Income (last 12 months)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'income'), where('date', '>=', yearAgo)),
        (snap) => {
          const list = snap.docs.map((d) => {
            const raw = d.data() as Omit<IncomeEntry, 'fbDocId'>;
            return { ...raw, id: raw.id || d.id, fbDocId: d.id };
          });
          setIncome(list);
          lsSet('fb_income_cache', list);
        },
        (err) => console.warn('income listener error:', err)
      )
    );

    // 8. Custom categories
    unsubs.push(
      onSnapshot(
        collection(db, 'custom_categories'),
        (snap) => {
          const list = snap.docs.map((d, i) => {
            const raw = d.data() as Partial<ExpenseCategory>;
            const palette = CUSTOM_CAT_COLORS[i % CUSTOM_CAT_COLORS.length];
            return {
              id: d.id,
              icon: raw.icon || '🏷️',
              label: raw.label || '自訂',
              color: raw.color || palette.color,
              bg: raw.bg || palette.bg,
              isCustom: true,
            };
          });
          setCustomCategories(list);
          lsSet('custom_categories', list);
        },
        (err) => console.warn('custom_categories listener error:', err)
      )
    );

    // 9. Shared gym templates
    unsubs.push(
      onSnapshot(
        collection(db, 'gym_shared_templates'),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<GymSharedTemplate, 'id'>),
          }));
          setSharedGymTemplates(list);
        },
        (err) => console.warn('gym_shared_templates listener error:', err)
      )
    );

    return () => {
      clearTimeout(timeout);
      unsubs.forEach((fn) => fn());
    };
  }, []);

  // Subscribe to per-member Gym Data
  useEffect(() => {
    const mid = currentMemberId || 'default';
    const localKey = `gym_data_${mid}`;

    // Load local backup immediately
    try {
      const raw = localStorage.getItem(localKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GymState>;
        setGymState({
          ...DEFAULT_GYM_STATE,
          ...parsed,
          settings: {
            ...DEFAULT_GYM_SETTINGS,
            ...(parsed.settings || {}),
            volumeGoals: {
              ...DEFAULT_GYM_SETTINGS.volumeGoals,
              ...(parsed.settings?.volumeGoals || {}),
            },
          },
        });
      }
    } catch {
      // ignore
    }

    const { db } = getFirebaseServices();
    if (!db || !currentMemberId) return;

    const unsub = onSnapshot(
      doc(db, 'gym_data', mid),
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<GymState>;
          const merged: GymState = {
            ...DEFAULT_GYM_STATE,
            ...data,
            plans: data.plans || [],
            workouts: data.workouts || [],
            templates: data.templates || [],
            bodyMetrics: data.bodyMetrics || [],
            activeWorkout: data.activeWorkout || null,
            pendingPlanId: data.pendingPlanId || null,
            settings: {
              ...DEFAULT_GYM_SETTINGS,
              ...(data.settings || {}),
              volumeGoals: {
                ...DEFAULT_GYM_SETTINGS.volumeGoals,
                ...(data.settings?.volumeGoals || {}),
              },
            },
          };
          setGymState(merged);
          try {
            localStorage.setItem(localKey, JSON.stringify(merged));
          } catch {
            // ignore
          }
        } else {
          // Seed default plans if this member has no gym_data doc yet
          const seeded: GymState = {
            ...DEFAULT_GYM_STATE,
            plans: createDefaultGymPlans(),
          };
          setGymState(seeded);
          try {
            await setDoc(doc(db, 'gym_data', mid), seeded);
          } catch {
            // ignore
          }
        }
      },
      (err) => console.warn('gym_data listener error:', err)
    );

    return () => unsub();
  }, [currentMemberId]);

  const currentMember = useMemo(() => {
    const found = members.find((m) => m.id === currentMemberId);
    if (found) return found;
    if (currentMemberId) {
      const savedName = typeof window !== 'undefined' ? localStorage.getItem('hsa_member_name') || '我' : '我';
      const savedAvatar =
        typeof window !== 'undefined' ? localStorage.getItem(`hsa_avatar_${currentMemberId}`) || '' : '';
      return { id: currentMemberId, name: savedName, avatarUrl: savedAvatar };
    }
    return null;
  }, [members, currentMemberId]);

  const rooms = useMemo<RoomCategory[]>(() => {
    const base: RoomCategory[] = [
      ...DEFAULT_ROOMS,
      ...customRooms.map((r) => ({ ...r, isCustom: true })),
    ];
    const seen = new Set(base.map((r) => r.id));
    for (const item of inventory) {
      if (item.roomId && !seen.has(item.roomId)) {
        seen.add(item.roomId);
        base.push({
          id: item.roomId,
          label: item.roomLabel || '自訂',
          icon: '',
          color: item.colorTag || '#94A3B8',
          isCustom: true,
        });
      }
    }
    return base;
  }, [customRooms, inventory]);

  const expenseCategories = useMemo<ExpenseCategory[]>(
    () => [...BASE_EXPENSE_CATEGORIES, ...customCategories],
    [customCategories]
  );

  /* ═══ MEMBER & AUTH ACTIONS ═══ */

  const completeOnboarding = useCallback(
    async (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const id = `m_${Date.now()}`;
      const newMember: FamilyMember = {
        id,
        name: trimmed,
        avatarUrl: '🦊',
        createdAt: new Date().toISOString(),
      };
      localStorage.setItem('hsa_member_id', id);
      localStorage.setItem('hsa_member_name', trimmed);
      setCurrentMemberId(id);
      setNeedsOnboarding(false);

      const { db } = getFirebaseServices();
      if (db) {
        try {
          await setDoc(doc(db, 'members', id), newMember, { merge: true });
        } catch (err) {
          console.warn('onboarding member save failed:', err);
        }
      }
      setMembers((prev) => (prev.some((m) => m.id === id) ? prev : [...prev, newMember]));
      showToast(`歡迎回家，${trimmed}！`);
    },
    [showToast]
  );

  const switchMember = useCallback(
    async (memberId: string, pin?: string): Promise<{ ok: boolean; error?: string }> => {
      const target = members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: '找不到該成員' };

      if (target.pinHash) {
        if (!pin) return { ok: false, error: 'PIN_REQUIRED' };
        const res = await fetch('/api/auth/pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify',
            memberId: target.id,
            pin,
            pinHash: target.pinHash,
          }),
        });
        const data = (await res.json()) as { valid?: boolean; error?: string };
        if (!data.valid) {
          return { ok: false, error: data.error || 'PIN 碼不正確' };
        }
      }

      setCurrentMemberId(target.id);
      localStorage.setItem('hsa_member_id', target.id);
      localStorage.setItem('hsa_member_name', target.name);
      showToast(`已切換為「${target.name}」`, 'info');
      return { ok: true };
    },
    [members, showToast]
  );

  const addMember = useCallback(
    async (name: string, emoji = '🌟') => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const id = `m_${Date.now()}`;
      const newMember: FamilyMember = {
        id,
        name: trimmed,
        avatarUrl: emoji,
        createdAt: new Date().toISOString(),
      };
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await setDoc(doc(db, 'members', id), newMember);
      } else {
        setMembers((prev) => {
          const next = [...prev, newMember];
          lsSet('members_cache', next);
          return next;
        });
      }
      showToast(`已新增成員「${trimmed}」`);
    },
    [isFirebaseOk, showToast]
  );

  const deleteMember = useCallback(
    async (memberId: string) => {
      if (members.length <= 1) {
        showToast('至少需保留一位家庭成員', 'warning');
        return;
      }
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'members', memberId));
      } else {
        setMembers((prev) => {
          const next = prev.filter((m) => m.id !== memberId);
          lsSet('members_cache', next);
          return next;
        });
      }
      if (memberId === currentMemberId) {
        const remaining = members.find((m) => m.id !== memberId);
        if (remaining) {
          setCurrentMemberId(remaining.id);
          localStorage.setItem('hsa_member_id', remaining.id);
          localStorage.setItem('hsa_member_name', remaining.name);
        }
      }
      showToast('已移除成員', 'info');
    },
    [members, currentMemberId, isFirebaseOk, showToast]
  );

  const updateMemberAvatar = useCallback(
    async (memberId: string, avatarUrl: string) => {
      if (avatarUrl) localStorage.setItem(`hsa_avatar_${memberId}`, avatarUrl);
      else localStorage.removeItem(`hsa_avatar_${memberId}`);

      setMembers((prev) => {
        const next = prev.map((m) => (m.id === memberId ? { ...m, avatarUrl } : m));
        lsSet('members_cache', next);
        return next;
      });

      const { db } = getFirebaseServices();
      const member = members.find((m) => m.id === memberId);
      if (db && isFirebaseOk) {
        await setDoc(
          doc(db, 'members', memberId),
          { id: memberId, name: member?.name || currentMember?.name || '我', avatarUrl },
          { merge: true }
        );
      }
      showToast('頭像已更新');
    },
    [members, currentMember, isFirebaseOk, showToast]
  );

  const uploadMemberAvatarFile = useCallback(
    async (memberId: string, file: File): Promise<string | null> => {
      try {
        const blob = await resizeImageToBlob(file, 400);
        const { storage } = getFirebaseServices();
        if (storage && isFirebaseOk) {
          const storageRef = ref(storage, `avatars/${memberId}_${Date.now()}.jpg`);
          await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
          const url = await getDownloadURL(storageRef);
          await updateMemberAvatar(memberId, url);
          return url;
        }
        // Offline fallback: data URL
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(blob);
        });
        await updateMemberAvatar(memberId, dataUrl);
        return dataUrl;
      } catch (err) {
        console.error('Avatar upload failed:', err);
        showToast('頭像上傳失敗，請重試', 'error');
        return null;
      }
    },
    [isFirebaseOk, updateMemberAvatar, showToast]
  );

  const setMemberPin = useCallback(
    async (memberId: string, pin: string | null): Promise<boolean> => {
      let pinHash = '';
      if (pin) {
        const res = await fetch('/api/auth/pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'hash', memberId, pin }),
        });
        const data = (await res.json()) as { pinHash?: string; error?: string };
        if (!res.ok || !data.pinHash) {
          showToast(data.error || 'PIN 格式需為 4-6 位數字', 'error');
          return false;
        }
        pinHash = data.pinHash;
      }

      setMembers((prev) => {
        const next = prev.map((m) => (m.id === memberId ? { ...m, pinHash } : m));
        lsSet('members_cache', next);
        return next;
      });

      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await setDoc(doc(db, 'members', memberId), { pinHash }, { merge: true });
      }
      showToast(pin ? '已啟用成員 PIN 保護' : '已移除成員 PIN 保護');
      return true;
    },
    [isFirebaseOk, showToast]
  );

  /* ═══ ROOM MANAGEMENT ═══ */

  const addCustomRoom = useCallback(
    (label: string, icon = '🏷️'): RoomCategory => {
      const nextRoom: RoomCategory = {
        id: `room_c_${Date.now()}`,
        label: label.trim(),
        icon,
        color: CUSTOM_ROOM_COLORS[customRooms.length % CUSTOM_ROOM_COLORS.length],
        isCustom: true,
      };
      const updated = [...customRooms, nextRoom];
      setCustomRooms(updated);
      lsSet('custom_rooms', updated);
      showToast(`已新增分類「${nextRoom.label}」`);
      return nextRoom;
    },
    [customRooms, showToast]
  );

  const renameCustomRoom = useCallback(
    async (roomId: string, newLabel: string) => {
      const trimmed = newLabel.trim();
      if (!trimmed) return;
      const updated = customRooms.map((r) => (r.id === roomId ? { ...r, label: trimmed } : r));
      setCustomRooms(updated);
      lsSet('custom_rooms', updated);

      const { db } = getFirebaseServices();
      const affected = inventory.filter((i) => i.roomId === roomId);
      if (db && isFirebaseOk) {
        await Promise.all(
          affected.map((item) => updateDoc(doc(db, 'inventory', item.id), { roomLabel: trimmed }))
        );
      }
      showToast(`分類已更名為「${trimmed}」`);
    },
    [customRooms, inventory, isFirebaseOk, showToast]
  );

  const deleteCustomRoom = useCallback(
    async (roomId: string) => {
      const updated = customRooms.filter((r) => r.id !== roomId);
      setCustomRooms(updated);
      lsSet('custom_rooms', updated);

      const other = DEFAULT_ROOMS[DEFAULT_ROOMS.length - 1];
      const { db } = getFirebaseServices();
      const affected = inventory.filter((i) => i.roomId === roomId);
      if (db && isFirebaseOk) {
        await Promise.all(
          affected.map((item) =>
            updateDoc(doc(db, 'inventory', item.id), {
              roomId: other.id,
              roomLabel: other.label,
              colorTag: other.color,
            })
          )
        );
      }
      showToast('已刪除自訂分類，原有物品已移至「其他」', 'info');
    },
    [customRooms, inventory, isFirebaseOk, showToast]
  );

  /* ═══ INVENTORY & SHOPPING ACTIONS ═══ */

  const autoCompleteRestockChore = useCallback(async () => {
    const today = getLocalDateString();
    const pending = chores.find((c) => c.date === today && c.title === RESTOCK_CHORE_TITLE && !c.completed);
    if (!pending) return;
    const nowTime = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
    const updates = {
      completed: true,
      completedBy: currentMember?.name || '我',
      completedAt: nowTime,
    };
    const { db } = getFirebaseServices();
    if (db && isFirebaseOk) {
      await updateDoc(doc(db, 'chores', pending.id), updates);
    } else {
      setChores((prev) => prev.map((c) => (c.id === pending.id ? { ...c, ...updates } : c)));
    }
    showToast('家務「🛒 補充物資」已自動完成！', 'info');
  }, [chores, currentMember, isFirebaseOk, showToast]);

  const addLedgerEntry = useCallback(
    async (payload: {
      amount: number;
      note: string;
      category: ExpenseCategory;
      memberId?: string;
      memberName?: string;
      date?: string;
      fixed?: boolean;
    }) => {
      const today = payload.date || getLocalDateString();
      const now = new Date();
      const entry: LedgerEntry = {
        id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        date: today,
        amount: payload.amount,
        note: payload.note.trim() || payload.category.label,
        catIcon: payload.category.icon,
        catLabel: payload.category.label,
        catBg: payload.category.bg,
        catColor: payload.category.color,
        time: now.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
        fixed: Boolean(payload.fixed),
        member: payload.memberName || currentMember?.name || '我',
        memberId: payload.memberId || currentMemberId || 'default',
      };

      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await setDoc(doc(db, 'ledger', entry.id), entry);
      } else {
        setLedger((prev) => {
          const next = [entry, ...prev];
          lsSet('ledger', next);
          return next;
        });
      }
      showToast(`${entry.catIcon} ${entry.note} $${entry.amount.toLocaleString()} 已記帳`);
    },
    [currentMember, currentMemberId, isFirebaseOk, showToast]
  );

  const saveInventoryItem = useCallback(
    async (data: Omit<InventoryItem, 'id'>, editId?: string) => {
      const { db } = getFirebaseServices();
      const payload = { ...data, updatedAt: new Date().toISOString() };

      if (editId) {
        if (db && isFirebaseOk) {
          await updateDoc(doc(db, 'inventory', editId), payload);
        } else {
          setInventory((prev) => prev.map((i) => (i.id === editId ? { ...i, ...payload } : i)));
        }
        showToast(`已更新「${data.name}」`);
      } else {
        const maxOrder = inventory.length > 0 ? Math.max(...inventory.map((i) => i.order ?? 0)) : -1;
        const withOrder = { ...payload, order: maxOrder + 1 };
        let newId = `local_${Date.now()}`;
        if (db && isFirebaseOk) {
          const docRef = await addDoc(collection(db, 'inventory'), withOrder);
          newId = docRef.id;
        } else {
          setInventory((prev) => [...prev, { id: newId, ...withOrder }]);
        }
        showToast(`已新增「${data.name}」`, 'success', {
          label: '撤銷',
          onUndo: async () => {
            if (db && isFirebaseOk) await deleteDoc(doc(db, 'inventory', newId));
            else setInventory((prev) => prev.filter((i) => i.id !== newId));
          },
        });
      }
    },
    [inventory, isFirebaseOk, showToast]
  );

  const updateInventoryQty = useCallback(
    async (id: string, delta: number) => {
      const target = inventory.find((i) => i.id === id);
      if (!target) return;
      const newQty = Math.max(0, (target.quantity ?? 0) + delta);
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'inventory', id), {
          quantity: newQty,
          updatedAt: new Date().toISOString(),
        });
      } else {
        setInventory((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: newQty } : i)));
      }
    },
    [inventory, isFirebaseOk]
  );

  const cycleInventoryStatus = useCallback(
    async (id: string) => {
      const target = inventory.find((i) => i.id === id);
      if (!target) return;
      const cycle: NonCountableStatus[] = ['充足', '快沒了', '沒了'];
      const curIdx = cycle.indexOf((target.status || '充足') as NonCountableStatus);
      const nextStatus = cycle[(curIdx + 1) % cycle.length];
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'inventory', id), {
          status: nextStatus,
          updatedAt: new Date().toISOString(),
        });
      } else {
        setInventory((prev) => prev.map((i) => (i.id === id ? { ...i, status: nextStatus } : i)));
      }
    },
    [inventory, isFirebaseOk]
  );

  const toggleInventoryBought = useCallback(
    async (id: string) => {
      const target = inventory.find((i) => i.id === id);
      if (!target) return;
      const nextBought = !target.bought;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'inventory', id), { bought: nextBought });
      } else {
        setInventory((prev) => prev.map((i) => (i.id === id ? { ...i, bought: nextBought } : i)));
      }
    },
    [inventory, isFirebaseOk]
  );

  const reorderInventoryItem = useCallback(
    async (id: string, direction: 'up' | 'down', visibleIds: string[]) => {
      const idx = visibleIds.indexOf(id);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= visibleIds.length) return;

      const a = inventory.find((i) => i.id === visibleIds[idx]);
      const b = inventory.find((i) => i.id === visibleIds[swapIdx]);
      if (!a || !b) return;

      const orderA = a.order ?? idx;
      const orderB = b.order ?? swapIdx;
      const newOrderA = orderA === orderB ? swapIdx : orderB;
      const newOrderB = orderA === orderB ? idx : orderA;

      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await Promise.all([
          updateDoc(doc(db, 'inventory', a.id), { order: newOrderA }),
          updateDoc(doc(db, 'inventory', b.id), { order: newOrderB }),
        ]);
      } else {
        setInventory((prev) =>
          prev.map((item) => {
            if (item.id === a.id) return { ...item, order: newOrderA };
            if (item.id === b.id) return { ...item, order: newOrderB };
            return item;
          })
        );
      }
    },
    [inventory, isFirebaseOk]
  );

  const deleteInventoryItem = useCallback(
    async (id: string) => {
      const backup = inventory.find((i) => i.id === id);
      if (!backup) return;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'inventory', id));
      } else {
        setInventory((prev) => prev.filter((i) => i.id !== id));
      }
      showToast(`已刪除「${backup.name}」`, 'info', {
        label: '復原',
        onUndo: async () => {
          const { id: _id, ...rest } = backup;
          if (db && isFirebaseOk) await setDoc(doc(db, 'inventory', id), rest);
          else setInventory((prev) => [...prev, backup]);
        },
      });
    },
    [inventory, isFirebaseOk, showToast]
  );

  const restockInventoryItems = useCallback(
    async (
      ids: string[],
      options?: { expenseAmount?: number; expenseNote?: string; addQty?: number }
    ) => {
      if (ids.length === 0) return;
      const today = getLocalDateString();
      const { db } = getFirebaseServices();
      const targets = inventory.filter((i) => ids.includes(i.id));
      const snapshots = targets.map((t) => ({ ...t }));

      for (const item of targets) {
        const updates: Partial<InventoryItem> = {
          bought: false,
          purchaseDate: today,
          lastRestockedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        if (item.isCountable) {
          const bump = options?.addQty ?? Math.max(1, (item.alertQty ?? 1) + 1);
          updates.quantity = (item.quantity ?? 0) + bump;
        } else {
          updates.status = '充足';
        }

        if (db && isFirebaseOk) {
          await updateDoc(doc(db, 'inventory', item.id), updates);
        } else {
          setInventory((prev) => prev.map((x) => (x.id === item.id ? { ...x, ...updates } : x)));
        }
      }

      if (options?.expenseAmount && options.expenseAmount > 0) {
        const shopCat =
          expenseCategories.find((c) => c.label === '購物') || BASE_EXPENSE_CATEGORIES[12];
        await addLedgerEntry({
          amount: options.expenseAmount,
          note: options.expenseNote || `補貨：${targets.map((t) => t.name).join('、')}`,
          category: shopCat,
        });
      }

      await autoCompleteRestockChore();

      showToast(`已完成補貨 ${targets.length} 項物品！`, 'success', {
        label: '撤銷',
        onUndo: async () => {
          for (const prevItem of snapshots) {
            const { id, ...rest } = prevItem;
            if (db && isFirebaseOk) await setDoc(doc(db, 'inventory', id), rest);
            else setInventory((cur) => cur.map((x) => (x.id === id ? prevItem : x)));
          }
        },
      });
    },
    [inventory, isFirebaseOk, expenseCategories, addLedgerEntry, autoCompleteRestockChore, showToast]
  );

  const addCustomShopItem = useCallback(
    async (item: {
      name: string;
      note?: string;
      qty?: string;
      roomId?: string;
      estimatedPrice?: number;
    }) => {
      const trimmed = item.name.trim();
      if (!trimmed) return;
      const payload: Omit<CustomShoppingItem, 'id'> = {
        name: trimmed,
        note: (item.note || '').trim(),
        bought: false,
        qty: item.qty || '',
        roomId: item.roomId || '',
        estimatedPrice: item.estimatedPrice || 0,
        createdAt: new Date().toISOString(),
        createdBy: currentMember?.name || '我',
      };
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await addDoc(collection(db, 'custom_shopping'), payload);
      } else {
        setCustomShopping((prev) => [...prev, { id: `cs_${Date.now()}`, ...payload }]);
      }
      showToast(`已加入待購「${trimmed}」`);
    },
    [currentMember, isFirebaseOk, showToast]
  );

  const toggleCustomShopBought = useCallback(
    async (id: string) => {
      const target = customShopping.find((i) => i.id === id);
      if (!target) return;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'custom_shopping', id), { bought: !target.bought });
      } else {
        setCustomShopping((prev) =>
          prev.map((i) => (i.id === id ? { ...i, bought: !target.bought } : i))
        );
      }
    },
    [customShopping, isFirebaseOk]
  );

  const completeCustomShopItem = useCallback(
    async (id: string, expenseAmount?: number, note?: string) => {
      const target = customShopping.find((i) => i.id === id);
      if (!target) return;

      if (expenseAmount && expenseAmount > 0) {
        const shopCat =
          expenseCategories.find((c) => c.label === '購物') || BASE_EXPENSE_CATEGORIES[12];
        await addLedgerEntry({
          amount: expenseAmount,
          note: note?.trim() || target.name,
          category: shopCat,
        });
      }

      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'custom_shopping', id));
      } else {
        setCustomShopping((prev) => prev.filter((i) => i.id !== id));
      }
      showToast(`已完成採買「${target.name}」`);
    },
    [customShopping, expenseCategories, addLedgerEntry, isFirebaseOk, showToast]
  );

  const deleteCustomShopItem = useCallback(
    async (id: string) => {
      const backup = customShopping.find((i) => i.id === id);
      if (!backup) return;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'custom_shopping', id));
      } else {
        setCustomShopping((prev) => prev.filter((i) => i.id !== id));
      }
      showToast(`已移除待購「${backup.name}」`, 'info', {
        label: '復原',
        onUndo: async () => {
          const { id: _id, ...rest } = backup;
          if (db && isFirebaseOk) await setDoc(doc(db, 'custom_shopping', id), rest);
          else setCustomShopping((prev) => [...prev, backup]);
        },
      });
    },
    [customShopping, isFirebaseOk, showToast]
  );

  /* ═══ CHORES & RECURRING ACTIONS ═══ */

  const addChores = useCallback(
    async (titles: string[]) => {
      const today = getLocalDateString();
      const { db } = getFirebaseServices();
      for (const title of titles) {
        const clean = title.trim();
        if (!clean) continue;
        const nc: Omit<ChoreItem, 'id'> = {
          title: clean,
          completed: false,
          completedBy: '',
          completedAt: '',
          date: today,
          points: 15,
        };
        if (db && isFirebaseOk) {
          await addDoc(collection(db, 'chores'), nc);
        } else {
          setChores((prev) => [...prev, { id: `c_${Date.now()}_${Math.random()}`, ...nc }]);
        }
      }
      showToast(`已新增 ${titles.length} 項今日家務`);
    },
    [isFirebaseOk, showToast]
  );

  const toggleChore = useCallback(
    async (id: string) => {
      const target = chores.find((c) => c.id === id);
      if (!target) return;
      const nextCompleted = !target.completed;
      const nowTime = new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' });
      const updates = {
        completed: nextCompleted,
        completedBy: nextCompleted ? currentMember?.name || '我' : '',
        completedAt: nextCompleted ? nowTime : '',
      };
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'chores', id), updates);
      } else {
        setChores((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
      }
      if (nextCompleted) {
        showToast(`太棒了！已完成「${target.title}」`);
      }
    },
    [chores, currentMember, isFirebaseOk, showToast]
  );

  const deleteChore = useCallback(
    async (id: string) => {
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'chores', id));
      } else {
        setChores((prev) => prev.filter((c) => c.id !== id));
      }
      showToast('已刪除家務', 'info');
    },
    [isFirebaseOk, showToast]
  );

  const saveRecurringTask = useCallback(
    async (data: Omit<RecurringTask, 'id'>, editId?: string) => {
      const { db } = getFirebaseServices();
      const payload = {
        ...data,
        createdAt: data.createdAt || new Date().toISOString(),
        createdBy: data.createdBy || currentMember?.name || '我',
      };
      if (editId) {
        if (db && isFirebaseOk) {
          await updateDoc(doc(db, 'recurring_tasks', editId), payload);
        } else {
          setRecurringTasks((prev) => prev.map((t) => (t.id === editId ? { ...t, ...payload } : t)));
        }
        showToast('週期任務已更新');
      } else {
        if (db && isFirebaseOk) {
          await addDoc(collection(db, 'recurring_tasks'), payload);
        } else {
          setRecurringTasks((prev) => [...prev, { id: `rt_${Date.now()}`, ...payload }]);
        }
        showToast(`已新增週期任務「${data.name}」`);
      }
    },
    [currentMember, isFirebaseOk, showToast]
  );

  const deleteRecurringTask = useCallback(
    async (id: string) => {
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'recurring_tasks', id));
      } else {
        setRecurringTasks((prev) => prev.filter((t) => t.id !== id));
      }
      showToast('已刪除週期任務', 'info');
    },
    [isFirebaseOk, showToast]
  );

  const triggerRecurringTaskNow = useCallback(
    async (id: string) => {
      const task = recurringTasks.find((t) => t.id === id);
      if (!task) return;
      const today = getLocalDateString();
      const nextDate = calculateNextDate(today, task.interval, task.unit);
      await addChores([`🔁 ${task.name}`]);
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'recurring_tasks', id), { nextDate });
      } else {
        setRecurringTasks((prev) => prev.map((t) => (t.id === id ? { ...t, nextDate } : t)));
      }
    },
    [recurringTasks, addChores, isFirebaseOk]
  );

  const completeRecurringTaskCycle = useCallback(
    async (id: string) => {
      const task = recurringTasks.find((t) => t.id === id);
      if (!task) return;
      const today = getLocalDateString();
      const nextDate = calculateNextDate(today, task.interval, task.unit);
      const updates = {
        nextDate,
        lastCompletedAt: new Date().toISOString(),
        lastCompletedBy: currentMember?.name || '我',
      };
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'recurring_tasks', id), updates);
      } else {
        setRecurringTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
      }
      showToast(`已完成「${task.name}」，下次到期：${nextDate}`);
    },
    [recurringTasks, currentMember, isFirebaseOk, showToast]
  );

  /* ═══ BUDGET & INCOME ACTIONS ═══ */

  const saveBudgetSettings = useCallback(
    (settings: BudgetSettings) => {
      setBudgetSettings(settings);
      lsSet('settings', settings);
      showToast('記帳預算設定已儲存');
    },
    [showToast]
  );

  const updateLedgerEntry = useCallback(
    async (id: string, updates: Partial<LedgerEntry>) => {
      const target = ledger.find((e) => e.id === id || e.fbDocId === id);
      const docId = target?.fbDocId || id;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'ledger', docId), updates);
      } else {
        setLedger((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
      }
      showToast('記帳紀錄已更新');
    },
    [ledger, isFirebaseOk, showToast]
  );

  const deleteLedgerEntry = useCallback(
    async (id: string) => {
      const target = ledger.find((e) => e.id === id || e.fbDocId === id);
      if (!target) return;
      const docId = target.fbDocId || target.id;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'ledger', docId));
      } else {
        setLedger((prev) => prev.filter((e) => e.id !== target.id));
      }
      showToast(`已刪除「${target.note}」`, 'info', {
        label: '復原',
        onUndo: async () => {
          const { fbDocId: _fb, ...rest } = target;
          if (db && isFirebaseOk) await setDoc(doc(db, 'ledger', docId), rest);
          else setLedger((prev) => [target, ...prev]);
        },
      });
    },
    [ledger, isFirebaseOk, showToast]
  );

  const addIncomeEntry = useCallback(
    async (payload: {
      amount: number;
      note: string;
      catIcon: string;
      catLabel: string;
      date?: string;
    }) => {
      const now = new Date();
      const entry: IncomeEntry = {
        id: `inc_${Date.now()}`,
        date: payload.date || getLocalDateString(),
        amount: payload.amount,
        note: payload.note.trim() || payload.catLabel,
        catIcon: payload.catIcon,
        catLabel: payload.catLabel,
        time: now.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
        member: currentMember?.name || '我',
        memberId: currentMemberId || 'default',
      };
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await setDoc(doc(db, 'income', entry.id), entry);
      } else {
        setIncome((prev) => [entry, ...prev]);
      }
      showToast(`${entry.catIcon} 已記錄收入 $${entry.amount.toLocaleString()}`);
    },
    [currentMember, currentMemberId, isFirebaseOk, showToast]
  );

  const updateIncomeEntry = useCallback(
    async (id: string, updates: Partial<IncomeEntry>) => {
      const target = income.find((e) => e.id === id || e.fbDocId === id);
      const docId = target?.fbDocId || id;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await updateDoc(doc(db, 'income', docId), updates);
      } else {
        setIncome((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
      }
      showToast('收入紀錄已更新');
    },
    [income, isFirebaseOk, showToast]
  );

  const deleteIncomeEntry = useCallback(
    async (id: string) => {
      const target = income.find((e) => e.id === id || e.fbDocId === id);
      if (!target) return;
      const docId = target.fbDocId || target.id;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'income', docId));
      } else {
        setIncome((prev) => prev.filter((e) => e.id !== target.id));
      }
      showToast(`已刪除收入「${target.note}」`, 'info', {
        label: '復原',
        onUndo: async () => {
          const { fbDocId: _fb, ...rest } = target;
          if (db && isFirebaseOk) await setDoc(doc(db, 'income', docId), rest);
          else setIncome((prev) => [target, ...prev]);
        },
      });
    },
    [income, isFirebaseOk, showToast]
  );

  const addCustomCategory = useCallback(
    async (icon: string, label: string) => {
      const palette = CUSTOM_CAT_COLORS[customCategories.length % CUSTOM_CAT_COLORS.length];
      const payload = {
        icon: icon.trim() || '🏷️',
        label: label.trim(),
        color: palette.color,
        bg: palette.bg,
      };
      if (!payload.label) return;
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await addDoc(collection(db, 'custom_categories'), payload);
      } else {
        setCustomCategories((prev) => [...prev, { id: `cc_${Date.now()}`, ...payload, isCustom: true }]);
      }
      showToast(`已新增自訂分類「${payload.label}」`);
    },
    [customCategories.length, isFirebaseOk, showToast]
  );

  const deleteCustomCategory = useCallback(
    async (id: string) => {
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'custom_categories', id));
      } else {
        setCustomCategories((prev) => prev.filter((c) => c.id !== id));
      }
      showToast('已刪除自訂分類', 'info');
    },
    [isFirebaseOk, showToast]
  );

  /* ═══ GYM ACTIONS ═══ */

  const updateGymState = useCallback(
    async (updater: (prev: GymState) => GymState) => {
      const next = updater(gymStateRef.current);
      setGymState(next);
      const mid = currentMemberId || 'default';
      try {
        localStorage.setItem(`gym_data_${mid}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        try {
          // Strip undefined values cleanly for Firestore
          const clean = JSON.parse(JSON.stringify(next));
          await setDoc(doc(db, 'gym_data', mid), clean);
        } catch (err) {
          console.warn('gym_data save error:', err);
        }
      }
    },
    [currentMemberId, isFirebaseOk]
  );

  const publishSharedGymTemplate = useCallback(
    async (tpl: GymSharedTemplate) => {
      const id = tpl.id || `tpl_${gymUid()}`;
      const payload: GymSharedTemplate = {
        ...tpl,
        id,
        author: tpl.author || currentMember?.name || '我',
        authorId: tpl.authorId || currentMemberId || 'default',
        sharedAt: Date.now(),
      };
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await setDoc(doc(db, 'gym_shared_templates', id), JSON.parse(JSON.stringify(payload)));
      } else {
        setSharedGymTemplates((prev) => [...prev.filter((t) => t.id !== id), payload]);
      }
      showToast(`已分享模板「${payload.name}」至家庭模板庫`);
    },
    [currentMember, currentMemberId, isFirebaseOk, showToast]
  );

  const deleteSharedGymTemplate = useCallback(
    async (id: string) => {
      const { db } = getFirebaseServices();
      if (db && isFirebaseOk) {
        await deleteDoc(doc(db, 'gym_shared_templates', id));
      } else {
        setSharedGymTemplates((prev) => prev.filter((t) => t.id !== id));
      }
      showToast('已移除共享模板', 'info');
    },
    [isFirebaseOk, showToast]
  );

  // Verify Firestore health once on boot (in case empty collections)
  useEffect(() => {
    const { db } = getFirebaseServices();
    if (!db) return;
    getDoc(doc(db, 'members', currentMemberId || '__ping__')).catch(() => {
      // ignore
    });
  }, [currentMemberId]);

  const value: HomeContextValue = {
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    dbStatus,
    loading,
    toasts,
    showToast,
    dismissToast,
    members,
    currentMemberId,
    currentMember,
    needsOnboarding,
    completeOnboarding,
    switchMember,
    addMember,
    deleteMember,
    updateMemberAvatar,
    uploadMemberAvatarFile,
    setMemberPin,
    rooms,
    addCustomRoom,
    renameCustomRoom,
    deleteCustomRoom,
    inventory,
    customShopping,
    saveInventoryItem,
    updateInventoryQty,
    cycleInventoryStatus,
    toggleInventoryBought,
    reorderInventoryItem,
    deleteInventoryItem,
    restockInventoryItems,
    addCustomShopItem,
    toggleCustomShopBought,
    completeCustomShopItem,
    deleteCustomShopItem,
    chores,
    recurringTasks,
    addChores,
    toggleChore,
    deleteChore,
    saveRecurringTask,
    deleteRecurringTask,
    triggerRecurringTaskNow,
    completeRecurringTaskCycle,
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
    updateIncomeEntry,
    deleteIncomeEntry,
    addCustomCategory,
    deleteCustomCategory,
    gymState,
    sharedGymTemplates,
    updateGymState,
    publishSharedGymTemplate,
    deleteSharedGymTemplate,
  };

  return <HomeContext.Provider value={value}>{children}</HomeContext.Provider>;
}

export function useHome() {
  const ctx = useContext(HomeContext);
  if (!ctx) throw new Error('useHome must be used within HomeProvider');
  return ctx;
}
