import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { BASE_EXPENSE_CATEGORIES, GYM_MUSCLES } from '@/lib/constants';
import type { ExpenseCategory, InventoryItem, MuscleId, RecurringUnit } from '@/types/home';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getLocalDateString(date?: Date): string {
  const d = date || new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysUntilDate(dateStr?: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export type ExpiryState = 'expired' | 'soon' | 'fresh' | 'none';

export function getExpiryInfo(expiryDate?: string): {
  state: ExpiryState;
  daysLeft: number | null;
  label: string;
} {
  const daysLeft = daysUntilDate(expiryDate);
  if (daysLeft === null) return { state: 'none', daysLeft: null, label: '' };
  if (daysLeft < 0) {
    return { state: 'expired', daysLeft, label: `已過期 ${Math.abs(daysLeft)} 天` };
  }
  if (daysLeft === 0) {
    return { state: 'soon', daysLeft: 0, label: '今天到期' };
  }
  if (daysLeft <= 7) {
    return { state: 'soon', daysLeft, label: `剩 ${daysLeft} 天到期` };
  }
  return { state: 'fresh', daysLeft, label: `剩 ${daysLeft} 天` };
}

export function isItemLowStock(item: InventoryItem): boolean {
  if (item.isCountable) {
    return item.quantity <= (item.alertQty ?? 1);
  }
  return item.status === '快沒了' || item.status === '沒了';
}

export function isItemOutOfStock(item: InventoryItem): boolean {
  if (item.isCountable) return item.quantity <= 0;
  return item.status === '沒了';
}

export function calculateNextDate(fromDateStr: string, interval: number, unit: RecurringUnit): string {
  const d = new Date(`${fromDateStr}T00:00:00`);
  if (unit === 'day') d.setDate(d.getDate() + interval);
  else if (unit === 'week') d.setDate(d.getDate() + interval * 7);
  else if (unit === 'month') d.setMonth(d.getMonth() + interval);
  else if (unit === 'year') d.setFullYear(d.getFullYear() + interval);
  return getLocalDateString(d);
}

export function unitLabel(unit: RecurringUnit): string {
  return { day: '天', week: '週', month: '個月', year: '年' }[unit] || unit;
}

export function formatCurrency(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}$${Math.abs(Math.round(amount)).toLocaleString('zh-TW')}`;
}

export function isEmojiString(str?: string): boolean {
  if (!str) return false;
  return !str.startsWith('http') && !str.startsWith('data:') && str.length <= 8;
}

export function guessExpenseCategory(
  hour: number,
  note: string,
  allCategories: ExpenseCategory[] = BASE_EXPENSE_CATEGORIES
): ExpenseCategory {
  const n = note.toLowerCase();
  const find = (label: string) =>
    allCategories.find((c) => c.label === label) || allCategories[allCategories.length - 1];

  // Exact match on custom categories first
  const customHit = allCategories.find((c) => c.isCustom && n.includes(c.label.toLowerCase()));
  if (customHit) return customHit;

  if (/早餐|蛋餅|豆漿|吐司|三明治|美而美|麥味登|早午餐|brunch/.test(n)) return find('早餐');
  if (/午餐|便當|自助餐|商業午餐|lunch/.test(n)) return find('午餐');
  if (/晚餐|火鍋|燒烤|牛排|拉麵|壽司|聚餐|dinner/.test(n)) return find('晚餐');
  if (/宵夜|鹹酥雞|滷味|永和豆漿|夜宵|麥當勞宵夜/.test(n)) return find('宵夜');
  if (/咖啡|奶茶|手搖|星巴克|50嵐|迷客夏|可不可|飲料|茶|拿鐵|美式|coffee|latte|tea/.test(n)) return find('飲料');
  if (/飯|麵|吃|食|水果|餅乾|零食|麵包|蛋糕|餐廳|小吃|外送|ubereats|foodpanda/.test(n)) return find('食');
  if (/衣|褲|鞋|帽|uniqlo|zara|網拍|服飾|外套|襪/.test(n)) return find('衣');
  if (/房租|水電|瓦斯|管理費|網路|電信|傢俱|ikea|日用品|衛生紙|洗碗精|洗衣精|補貨/.test(n)) return find('住');
  if (/捷運|公車|高鐵|台鐵|油錢|加油|停車|uber|計程車|悠遊卡|車票|機車|保養/.test(n)) return find('行');
  if (/書|課程|學費|補習|文具|進修|udemy|book/.test(n)) return find('育');
  if (/電影|遊戲|netflix|spotify|唱歌|ktv|旅遊|門票|健身|gym|娛樂/.test(n)) return find('樂');
  if (/醫|診所|藥|掛號|牙醫|健檢|保健|維他命/.test(n)) return find('醫');
  if (/購物|全聯|家樂福|costco|好市多|蝦皮|momo|pchome|超商|7-11|全家|寶雅|超市/.test(n)) return find('購物');

  // Time-of-day fallback when note is blank or generic
  if (!n || n.length <= 2) {
    if (hour >= 5 && hour < 11) return find('早餐');
    if (hour >= 11 && hour < 15) return find('午餐');
    if (hour >= 17 && hour < 21) return find('晚餐');
    if (hour >= 21 || hour < 4) return find('宵夜');
  }
  return find('其他');
}

export interface ParsedExpense {
  amount: number;
  note: string;
  cat: ExpenseCategory;
}

export function parseExpenseText(
  raw: string,
  allCategories: ExpenseCategory[] = BASE_EXPENSE_CATEGORIES,
  hour = new Date().getHours()
): ParsedExpense | null {
  const cleaned = raw.trim().replace(/[,，]/g, '');
  if (!cleaned) return null;

  // Match first positive number (supports decimals and optional $ / NT$ / 元 / 塊)
  const numMatch = cleaned.match(/(?:NT\$|\$)?\s*(\d+(?:\.\d{1,2})?)\s*(?:元|塊|NTD)?/i);
  if (!numMatch) return null;

  const amount = parseFloat(numMatch[1]);
  if (!amount || amount <= 0 || Number.isNaN(amount)) return null;

  const noteRaw = cleaned.replace(numMatch[0], ' ').replace(/\s+/g, ' ').trim();
  const cat = guessExpenseCategory(hour, noteRaw, allCategories);
  return {
    amount,
    note: noteRaw || cat.label,
    cat,
  };
}

export function gymUid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export function gymFmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec}s`;
}

export function gymEpley1RM(weight: number | string, reps: number | string): number {
  const w = typeof weight === 'number' ? weight : parseFloat(weight) || 0;
  const r = typeof reps === 'number' ? reps : parseInt(reps, 10) || 0;
  if (!w || !r) return 0;
  if (r === 1) return w;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}

export function gymStartOfWeek(ts: number): number {
  const d = new Date(ts);
  const day = d.getDay() || 7;
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (day - 1));
  return d.getTime();
}

export function getMuscleMeta(id: MuscleId) {
  return GYM_MUSCLES.find((m) => m.id === id) || GYM_MUSCLES[0];
}

export async function resizeImageToBlob(file: File, maxSize = 400): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > height) {
        if (width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        }
      } else if (height > maxSize) {
        width = Math.round((width * maxSize) / height);
        height = maxSize;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('Canvas not supported'));
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('Image compression failed'));
        },
        'image/jpeg',
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}
