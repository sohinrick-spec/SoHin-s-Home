export type AppTab = 'dashboard' | 'chores' | 'budget' | 'monthly' | 'gym';
export type ThemeMode = 'dark' | 'light';
export type DbStatus = 'connecting' | 'online' | 'offline';

export interface RoomCategory {
  id: string;
  label: string;
  icon: string;
  color: string;
  isCustom?: boolean;
}

export type NonCountableStatus = '充足' | '快沒了' | '沒了';

export interface InventoryItem {
  id: string;
  name: string;
  isCountable: boolean;
  status: NonCountableStatus | '';
  quantity: number;
  alertQty: number;
  unit?: string;
  expiryDate: string;
  purchaseDate: string;
  memo: string;
  colorTag: string;
  roomId: string;
  roomLabel: string;
  order?: number;
  updatedAt?: string;
  lastRestockedAt?: string;
  bought?: boolean;
}

export interface CustomShoppingItem {
  id: string;
  name: string;
  note: string;
  bought: boolean;
  qty?: string;
  estimatedPrice?: number;
  roomId?: string;
  createdAt: string;
  createdBy: string;
}

export interface ChoreItem {
  id: string;
  title: string;
  completed: boolean;
  completedBy: string;
  completedAt: string;
  date: string;
  points?: number;
  roomId?: string;
}

export type RecurringUnit = 'day' | 'week' | 'month' | 'year';

export interface RecurringTask {
  id: string;
  name: string;
  interval: number;
  unit: RecurringUnit;
  nextDate: string;
  createdAt?: string;
  createdBy?: string;
  lastCompletedAt?: string;
  lastCompletedBy?: string;
}

export interface ExpenseCategory {
  id?: string;
  icon: string;
  label: string;
  bg: string;
  color: string;
  isCustom?: boolean;
}

export interface LedgerEntry {
  id: string;
  fbDocId?: string;
  date: string;
  amount: number;
  note: string;
  catIcon: string;
  catLabel: string;
  catBg?: string;
  catColor?: string;
  time: string;
  fixed?: boolean;
  member: string;
  memberId: string;
}

export interface IncomeEntry {
  id: string;
  fbDocId?: string;
  date: string;
  amount: number;
  note: string;
  catIcon: string;
  catLabel: string;
  time: string;
  member: string;
  memberId: string;
}

export interface FixedExpense {
  id: string;
  name: string;
  amount: number;
  day: number;
  catLabel: string;
}

export interface BudgetSettings {
  monthlyBudget: number;
  salaryDay: number;
  fixedExpenses: FixedExpense[];
}

export interface FamilyMember {
  id: string;
  name: string;
  avatarUrl?: string;
  createdAt?: string;
  pinHash?: string;
  role?: string;
  accentColor?: string;
}

/* ═══ GYM TYPES (100% compatible with Firestore gym_data & gym_shared_templates) ═══ */

export type MuscleId = 'chest' | 'back' | 'shoulders' | 'legs' | 'arms' | 'core' | 'cardio';

export interface GymPlanExercise {
  id: string;
  name: string;
  muscle: MuscleId;
  sets: number;
  reps: string;
  notes?: string;
  supersetWith?: string | null;
}

export interface GymTextItem {
  text: string;
}

export interface GymPlan {
  id: string;
  name: string;
  tip?: string;
  cycleLen?: number;
  deloadWeek?: number;
  startDate?: number;
  exercises: GymPlanExercise[];
  warmup?: GymTextItem[];
  cooldown?: GymTextItem[];
}

export interface GymSetLog {
  weight: string | number;
  reps: string | number;
  done: boolean;
  rpe?: number | null;
  isPR?: boolean;
}

export interface GymWorkoutExercise {
  id: string;
  name: string;
  muscle: MuscleId;
  targetReps?: string;
  notes?: string;
  supersetWith?: string | null;
  sets: GymSetLog[];
}

export interface GymCheckin {
  sleep: number | null;
  stress: number | null;
  weight: number | null;
  soreness: string[];
}

export interface GymWorkout {
  id: string;
  planId?: string;
  planName: string;
  date: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  checkin?: GymCheckin | null;
  warmupSets?: GymTextItem[];
  cooldownSets?: GymTextItem[];
  exercises: GymWorkoutExercise[];
  notes?: string;
}

export interface GymBodyMetric {
  date: number;
  weight: number;
  bodyFat?: number;
}

export interface GymSettings {
  restTime: number;
  sound: boolean;
  autoTimer: boolean;
  showCheckin: boolean;
  volumeGoals: Record<MuscleId, number>;
}

export interface GymSharedTemplate {
  id: string;
  name: string;
  tip?: string;
  author?: string;
  authorId?: string;
  sharedAt?: number;
  exercises: GymPlanExercise[];
  warmup?: GymTextItem[];
  cooldown?: GymTextItem[];
}

export interface GymState {
  plans: GymPlan[];
  workouts: GymWorkout[];
  templates: GymSharedTemplate[];
  bodyMetrics: GymBodyMetric[];
  activeWorkout: GymWorkout | null;
  pendingPlanId: string | null;
  settings: GymSettings;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  undoLabel?: string;
  onUndo?: () => Promise<void> | void;
}
