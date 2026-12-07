import type { ExpenseCategory, GymPlan, GymSettings, MuscleId, RoomCategory } from '@/types/home';

export const DEFAULT_ROOMS: RoomCategory[] = [
  { id: 'room_living', label: '客廳', icon: '🛋️', color: '#38BDF8' },
  { id: 'room_bedroom', label: '房間', icon: '🛏️', color: '#A78BFA' },
  { id: 'room_kitchen', label: '廚房', icon: '🍳', color: '#FBBF24' },
  { id: 'room_bathroom', label: '廁所', icon: '🚿', color: '#22D3EE' },
  { id: 'room_fridge', label: '冰箱', icon: '🧊', color: '#34D399' },
  { id: 'room_other', label: '其他', icon: '📦', color: '#94A3B8' },
];

export const CUSTOM_ROOM_COLORS = ['#FB7185', '#FBBF24', '#34D399', '#A78BFA', '#38BDF8', '#F97316'];

export const CHORE_PRESETS = [
  { emoji: '🧹', name: '掃地拖地', points: 20, roomId: 'room_living' },
  { emoji: '🍽️', name: '洗碗', points: 15, roomId: 'room_kitchen' },
  { emoji: '🧺', name: '洗衣服', points: 20, roomId: 'room_bathroom' },
  { emoji: '🗑️', name: '倒垃圾', points: 10, roomId: 'room_kitchen' },
  { emoji: '🚿', name: '清潔浴室', points: 25, roomId: 'room_bathroom' },
  { emoji: '🪟', name: '擦窗戶', points: 20, roomId: 'room_living' },
  { emoji: '🛏️', name: '整理床鋪', points: 10, roomId: 'room_bedroom' },
  { emoji: '🧽', name: '清潔廚房', points: 25, roomId: 'room_kitchen' },
  { emoji: '🛒', name: '補充物資', points: 20, roomId: 'room_other' },
  { emoji: '🐾', name: '整理玄關', points: 10, roomId: 'room_living' },
];

export const RESTOCK_CHORE_TITLE = '🛒 補充物資';

export const BASE_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  { icon: '🍳', label: '早餐', bg: 'rgba(251,191,36,0.16)', color: '#FBBF24' },
  { icon: '🍱', label: '午餐', bg: 'rgba(52,211,153,0.16)', color: '#34D399' },
  { icon: '🍽️', label: '晚餐', bg: 'rgba(56,189,248,0.16)', color: '#38BDF8' },
  { icon: '🌙', label: '宵夜', bg: 'rgba(167,139,250,0.16)', color: '#A78BFA' },
  { icon: '☕', label: '飲料', bg: 'rgba(251,113,133,0.16)', color: '#FB7185' },
  { icon: '🍚', label: '食', bg: 'rgba(251,191,36,0.16)', color: '#FBBF24' },
  { icon: '👕', label: '衣', bg: 'rgba(56,189,248,0.16)', color: '#38BDF8' },
  { icon: '🏠', label: '住', bg: 'rgba(52,211,153,0.16)', color: '#34D399' },
  { icon: '🚗', label: '行', bg: 'rgba(249,115,22,0.16)', color: '#FB923C' },
  { icon: '📚', label: '育', bg: 'rgba(167,139,250,0.16)', color: '#A78BFA' },
  { icon: '🎮', label: '樂', bg: 'rgba(244,114,182,0.16)', color: '#F472B6' },
  { icon: '💊', label: '醫', bg: 'rgba(248,113,113,0.16)', color: '#F87171' },
  { icon: '🛒', label: '購物', bg: 'rgba(96,165,250,0.16)', color: '#60A5FA' },
  { icon: '💳', label: '其他', bg: 'rgba(148,163,184,0.16)', color: '#94A3B8' },
];

export const CUSTOM_CAT_COLORS = [
  { color: '#34D399', bg: 'rgba(52,211,153,0.16)' },
  { color: '#FBBF24', bg: 'rgba(251,191,36,0.16)' },
  { color: '#38BDF8', bg: 'rgba(56,189,248,0.16)' },
  { color: '#F87171', bg: 'rgba(248,113,113,0.16)' },
  { color: '#A78BFA', bg: 'rgba(167,139,250,0.16)' },
  { color: '#FB7185', bg: 'rgba(251,113,133,0.16)' },
  { color: '#22D3EE', bg: 'rgba(34,211,238,0.16)' },
  { color: '#FB923C', bg: 'rgba(251,146,60,0.16)' },
];

export const INCOME_CATEGORIES = [
  { icon: '💼', label: '薪水' },
  { icon: '🧧', label: '紅包' },
  { icon: '💻', label: '兼職' },
  { icon: '🎁', label: '禮金' },
  { icon: '📈', label: '投資' },
  { icon: '💰', label: '其他' },
];

export const AVATAR_PRESETS = [
  '🦊', '🐱', '🐶', '🐻', '🐼', '🦁', '🐰', '🦉',
  '🦄', '🐸', '🐙', '🌟', '⚡', '🔥', '🌿', '🎧',
];

export const QUICK_SHOP_PRESETS = [
  { name: '鮮奶', icon: '🥛', roomId: 'room_fridge' },
  { name: '雞蛋', icon: '🥚', roomId: 'room_fridge' },
  { name: '衛生紙', icon: '🧻', roomId: 'room_bathroom' },
  { name: '洗碗精', icon: '🫧', roomId: 'room_kitchen' },
  { name: '洗衣精', icon: '🧺', roomId: 'room_bathroom' },
  { name: '礦泉水', icon: '💧', roomId: 'room_kitchen' },
  { name: '吐司', icon: '🍞', roomId: 'room_fridge' },
  { name: '垃圾袋', icon: '🗑️', roomId: 'room_kitchen' },
];

export const GYM_MUSCLES: { id: MuscleId; name: string; color: string }[] = [
  { id: 'chest', name: '胸', color: '#FB7185' },
  { id: 'back', name: '背', color: '#38BDF8' },
  { id: 'shoulders', name: '肩', color: '#FBBF24' },
  { id: 'legs', name: '腿', color: '#34D399' },
  { id: 'arms', name: '手臂', color: '#FB923C' },
  { id: 'core', name: '核心', color: '#A78BFA' },
  { id: 'cardio', name: '心肺', color: '#22D3EE' },
];

export const GYM_EX_BY_MUSCLE: Record<MuscleId, string[]> = {
  chest: ['槓鈴臥推', '啞鈴臥推', '上斜臥推', '下斜臥推', '啞鈴飛鳥', '蝴蝶機夾胸', '坐姿器械胸推', '伏地挺身', '纜繩夾胸', '史密斯機臥推'],
  back: ['槓鈴硬舉', '槓鈴划船', '啞鈴划船', '滑輪下拉', '坐姿划船', '引體向上', '反握引體向上', 'T字划船', '滑輪面拉', '背部伸展', '早安式硬舉'],
  shoulders: ['槓鈴肩推', '啞鈴肩推', '史密斯機肩推', '側平舉', '前平舉', '俯身飛鳥', '纜繩側平舉', '阿諾肩推', '直立划船', '聳肩'],
  legs: ['槓鈴深蹲', '前蹲', '哈克深蹲機', '腿推', '保加利亞分腿蹲', '羅馬尼亞硬舉', '腿屈伸', '腿彎舉', '髖推', '臀推', '弓步蹲', '酒杯深蹲', '器械腿屈伸', '北歐腿彎舉', '小腿提踵'],
  arms: ['槓鈴二頭彎舉', '啞鈴二頭彎舉', '錘式彎舉', '纜繩二頭彎舉', '傳教士彎舉', '三頭下壓', '過頭三頭伸展', '雙槓臂屈伸', '窄距臥推', '法式推舉', '纜繩三頭下壓'],
  core: ['平板支撐', '側棒式', '捲腹', '仰臥起坐', '俄羅斯轉體', '死蟲式', '懸吊抬腿', '滾輪', '纜繩捲腹', '鳥狗式'],
  cardio: ['跑步機', '橢圓機', '划船機', '腳踏車', '跳繩', 'HIIT', '快走', '爬樓梯', '戰繩', '跳箱'],
};

export const DEFAULT_GYM_SETTINGS: GymSettings = {
  restTime: 90,
  sound: true,
  autoTimer: true,
  showCheckin: true,
  volumeGoals: {
    chest: 12,
    back: 14,
    shoulders: 10,
    legs: 14,
    arms: 8,
    core: 6,
    cardio: 0,
  },
};

export function createDefaultGymPlans(): GymPlan[] {
  const now = Date.now();
  return [
    {
      id: 'plan_lower_a',
      name: 'Day 1: 下肢 A',
      tip: '建立整體下肢基礎力量',
      cycleLen: 4,
      deloadWeek: 4,
      startDate: now,
      warmup: [{ text: '動態伸展 5 分鐘 + 徒手深蹲 15 下' }],
      cooldown: [{ text: '股四頭 / 腿後側靜態伸展各 45 秒' }],
      exercises: [
        { id: 'ex_1', name: '器械腿推', muscle: 'legs', sets: 4, reps: '10-12', notes: '', supersetWith: null },
        { id: 'ex_2', name: '哈克深蹲機', muscle: 'legs', sets: 3, reps: '10-12', notes: '', supersetWith: null },
        { id: 'ex_3', name: '器械腿屈伸', muscle: 'legs', sets: 3, reps: '12-15', notes: '', supersetWith: null },
        { id: 'ex_4', name: '平板支撐', muscle: 'core', sets: 3, reps: '30-60秒', notes: '', supersetWith: null },
      ],
    },
    {
      id: 'plan_upper_a',
      name: 'Day 2: 上肢 A',
      tip: '水平推拉，改善圓肩',
      cycleLen: 4,
      deloadWeek: 4,
      startDate: now,
      warmup: [{ text: '彈力帶肩關節繞環 20 次' }],
      cooldown: [{ text: '胸大肌開胸伸展 + 背闊肌放鬆' }],
      exercises: [
        { id: 'ex_5', name: '滑輪下拉', muscle: 'back', sets: 4, reps: '10-12', notes: '', supersetWith: null },
        { id: 'ex_6', name: '坐姿器械胸推', muscle: 'chest', sets: 4, reps: '10-12', notes: '', supersetWith: null },
        { id: 'ex_7', name: '三頭下壓', muscle: 'arms', sets: 3, reps: '12-15', notes: '', supersetWith: null },
      ],
    },
  ];
}
