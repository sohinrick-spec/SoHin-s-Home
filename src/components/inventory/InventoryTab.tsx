'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Download,
  LayoutGrid,
  List,
  Minus,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { QUICK_SHOP_PRESETS } from '@/lib/constants';
import { cn, getExpiryInfo, isItemLowStock, isItemOutOfStock } from '@/lib/utils';
import {
  InventoryItemModal,
  RestockCheckoutModal,
  RoomMgmtModal,
} from '@/components/inventory/InventoryModals';
import type { CustomShoppingItem, InventoryItem } from '@/types/home';

type StatusFilter = 'all' | 'low' | 'soon' | 'expired';
type SortMode = 'custom' | 'expiry' | 'stock';

export function InventoryTab() {
  const {
    rooms,
    inventory,
    customShopping,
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
    showToast,
  } = useHome();

  // Shopping state (Bring! tile mode vs AnyList compact mode)
  const [shopViewMode, setShopViewMode] = useState<'tiles' | 'list'>('tiles');
  const [quickShopInput, setQuickShopInput] = useState('');

  // Inventory filter & search state
  const [search, setSearch] = useState('');
  const [activeRoom, setActiveRoom] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('custom');

  // Modals
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [roomMgmtOpen, setRoomMgmtOpen] = useState(false);
  const [checkoutState, setCheckoutState] = useState<{
    open: boolean;
    mode: 'inventory' | 'custom';
    ids: string[];
    title: string;
    summary: string;
  }>({ open: false, mode: 'inventory', ids: [], title: '', summary: '' });

  // KPI metrics
  const stats = useMemo(() => {
    const lowStock = inventory.filter((i) => isItemLowStock(i));
    const expired = inventory.filter((i) => getExpiryInfo(i.expiryDate).state === 'expired');
    const soon = inventory.filter((i) => getExpiryInfo(i.expiryDate).state === 'soon');
    const boughtInv = lowStock.filter((i) => i.bought);
    const boughtCustom = customShopping.filter((i) => i.bought);
    return {
      total: inventory.length,
      lowStock,
      expired,
      soon,
      shoppingTotal: lowStock.length + customShopping.length,
      boughtInv,
      boughtCustom,
      checkedCount: boughtInv.length + boughtCustom.length,
    };
  }, [inventory, customShopping]);

  // Room counts
  const roomCounts = useMemo(() => {
    const map: Record<string, number> = { all: inventory.length };
    for (const item of inventory) {
      map[item.roomId] = (map[item.roomId] || 0) + 1;
    }
    return map;
  }, [inventory]);

  // Filtered & sorted inventory
  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = inventory.filter((item) => {
      if (activeRoom !== 'all' && item.roomId !== activeRoom) return false;
      if (q) {
        const hay = `${item.name} ${item.memo || ''} ${item.roomLabel || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'low' && !isItemLowStock(item)) return false;
      if (statusFilter === 'soon' && getExpiryInfo(item.expiryDate).state !== 'soon') return false;
      if (statusFilter === 'expired' && getExpiryInfo(item.expiryDate).state !== 'expired') return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'expiry') {
        const da = getExpiryInfo(a.expiryDate).daysLeft ?? 99999;
        const db = getExpiryInfo(b.expiryDate).daysLeft ?? 99999;
        return da - db;
      }
      if (sortMode === 'stock') {
        const sa = isItemOutOfStock(a) ? 0 : isItemLowStock(a) ? 1 : 2;
        const sb = isItemOutOfStock(b) ? 0 : isItemLowStock(b) ? 1 : 2;
        if (sa !== sb) return sa - sb;
        return (a.quantity ?? 0) - (b.quantity ?? 0);
      }
      return (a.order ?? 9999) - (b.order ?? 9999);
    });
  }, [inventory, activeRoom, search, statusFilter, sortMode]);

  const visibleIds = useMemo(() => filteredInventory.map((i) => i.id), [filteredInventory]);

  const handleQuickAddShop = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickShopInput.trim();
    if (!trimmed) return;
    await addCustomShopItem({ name: trimmed });
    setQuickShopInput('');
  };

  const handleOpenRestockAll = () => {
    const invIds = stats.boughtInv.length > 0 ? stats.boughtInv.map((i) => i.id) : stats.lowStock.map((i) => i.id);
    const customIds = stats.boughtCustom.map((i) => i.id);
    const names = [
      ...inventory.filter((i) => invIds.includes(i.id)).map((i) => i.name),
      ...customShopping.filter((i) => customIds.includes(i.id)).map((i) => i.name),
    ];
    if (names.length === 0) return;

    setCheckoutState({
      open: true,
      mode: 'inventory',
      ids: [...invIds, ...customIds.map((c) => `custom:${c}`)],
      title: `完成採買補貨（${names.length} 項）`,
      summary: names.join('、'),
    });
  };

  const handleConfirmCheckout = async (amount?: number, note?: string) => {
    if (checkoutState.mode === 'custom') {
      await completeCustomShopItem(checkoutState.ids[0], amount, note);
      return;
    }

    const invIds = checkoutState.ids.filter((id) => !id.startsWith('custom:'));
    const customIds = checkoutState.ids
      .filter((id) => id.startsWith('custom:'))
      .map((id) => id.replace('custom:', ''));

    if (invIds.length > 0) {
      await restockInventoryItems(invIds, { expenseAmount: amount, expenseNote: note });
      for (const cid of customIds) {
        await completeCustomShopItem(cid);
      }
    } else if (customIds.length > 0) {
      await completeCustomShopItem(customIds[0], amount, note);
      for (const cid of customIds.slice(1)) {
        await completeCustomShopItem(cid);
      }
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await fetch('/api/export/csv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: 'sohins-home-inventory.csv',
          headers: ['物品名稱', '分類', '模式', '數量/狀態', '提醒門檻', '有效期限', '購買日期', '備註'],
          rows: inventory.map((i) => [
            i.name,
            i.roomLabel,
            i.isCountable ? '數量' : '狀態',
            i.isCountable ? `${i.quantity}${i.unit || ''}` : i.status,
            i.isCountable ? i.alertQty : '-',
            i.expiryDate || '',
            i.purchaseDate || '',
            i.memo || '',
          ]),
        }),
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sohins-home-inventory.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('已匯出家庭庫存 CSV');
    } catch {
      showToast('匯出失敗', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-6">
      {/* ═══ PAGE HEADER ═══ */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400 mb-1.5">
            <Sparkles className="h-3 w-3" /> Bring! × AnyList 智慧庫存與採買
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight">家庭庫存與待購清單</h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)] hover:border-[var(--border-strong)] transition"
          >
            <Download className="h-3.5 w-3.5" /> 匯出 CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setItemModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-400 transition"
          >
            <Plus className="h-4 w-4" /> 新增物品
          </button>
        </div>
      </div>

      {/* ═══ INTERACTIVE KPI ALERT STRIP ═══ */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={cn(
            'rounded-2xl border p-3.5 text-left transition-all',
            statusFilter === 'all'
              ? 'border-sky-500/50 bg-sky-500/10'
              : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
          )}
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
            <span>待購總數</span>
            <ShoppingCart className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1.5 text-2xl font-black text-sky-400">{stats.shoppingTotal}</div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {stats.checkedCount > 0 ? `已勾選 ${stats.checkedCount} 項` : '自動偵測低庫存'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'low' ? 'all' : 'low')}
          className={cn(
            'rounded-2xl border p-3.5 text-left transition-all',
            statusFilter === 'low'
              ? 'border-amber-500/60 bg-amber-500/12'
              : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
          )}
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
            <span>低庫存警戒</span>
            <Package className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 text-2xl font-black text-amber-400">{stats.lowStock.length}</div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            共 {stats.total} 件庫存
          </div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'soon' ? 'all' : 'soon')}
          className={cn(
            'rounded-2xl border p-3.5 text-left transition-all',
            statusFilter === 'soon'
              ? 'border-orange-500/60 bg-orange-500/12'
              : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
          )}
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
            <span>7天內到期</span>
            <Clock className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-1.5 text-2xl font-black text-orange-400">{stats.soon.length}</div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">優先食用 / 消耗</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'expired' ? 'all' : 'expired')}
          className={cn(
            'rounded-2xl border p-3.5 text-left transition-all',
            statusFilter === 'expired'
              ? 'border-rose-500/60 bg-rose-500/12'
              : stats.expired.length > 0
              ? 'border-rose-500/35 bg-rose-500/5 hover:border-rose-500/60'
              : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]'
          )}
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
            <span>已過期警示</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-1.5 text-2xl font-black text-rose-400">{stats.expired.length}</div>
          <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
            {stats.expired.length > 0 ? '點擊立即檢視' : '全部新鮮安全'}
          </div>
        </button>
      </div>

      {/* ═══ MAIN 2-COLUMN WORKSPACE (Shopping + Smart Pantry) ═══ */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* ─── LEFT: BRING! × ANYLIST SMART SHOPPING CART ─── */}
        <section className="xl:col-span-5 min-w-0 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <ShoppingBag className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold">智慧採買清單</h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  點擊卡片標記「已放入購物車」
                </p>
              </div>
            </div>

            {/* Tile / List Toggle */}
            <div className="flex rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-0.5">
              <button
                type="button"
                onClick={() => setShopViewMode('tiles')}
                title="Bring! 方塊模式"
                className={cn(
                  'rounded-lg p-1.5 transition',
                  shopViewMode === 'tiles'
                    ? 'bg-[var(--surface-3)] text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShopViewMode('list')}
                title="AnyList 清單模式"
                className={cn(
                  'rounded-lg p-1.5 transition',
                  shopViewMode === 'list'
                    ? 'bg-[var(--surface-3)] text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                )}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Instant Quick-Add Bar */}
          <form onSubmit={handleQuickAddShop} className="flex gap-2">
            <input
              type="text"
              value={quickShopInput}
              onChange={(e) => setQuickShopInput(e.target.value)}
              placeholder="快速新增臨時待購（如：無糖豆漿、電池）…"
              className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2 text-xs font-semibold focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!quickShopInput.trim()}
              className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-40 transition"
            >
              加入
            </button>
          </form>

          {/* Bring!-style 1-Tap Frequent Suggestions */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {QUICK_SHOP_PRESETS.map((preset) => {
              const alreadyListed =
                customShopping.some((c) => c.name === preset.name) ||
                stats.lowStock.some((i) => i.name === preset.name);
              return (
                <button
                  key={preset.name}
                  type="button"
                  disabled={alreadyListed}
                  onClick={() => addCustomShopItem({ name: preset.name, roomId: preset.roomId })}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition',
                    alreadyListed
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 opacity-60'
                      : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:border-amber-400/50 hover:text-[var(--text)]'
                  )}
                >
                  <span>{preset.icon}</span>
                  <span>{preset.name}</span>
                  {!alreadyListed && <Plus className="h-2.5 w-2.5 opacity-60" />}
                </button>
              );
            })}
          </div>

          {/* Shopping Items Display */}
          {stats.shoppingTotal === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] py-10 text-center space-y-1.5">
              <CheckCircle2 className="h-8 w-8 mx-auto text-emerald-400/70" />
              <div className="text-sm font-bold">目前無待購物品！</div>
              <p className="text-xs text-[var(--text-muted)]">所有家庭物資充足，可隨時在上方快速加入臨時採買</p>
            </div>
          ) : shopViewMode === 'tiles' ? (
            /* ── BRING! VISUAL TILES VIEW ── */
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-2.5">
                {stats.lowStock.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => toggleInventoryBought(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && toggleInventoryBought(item.id)}
                    className={cn(
                      'group relative cursor-pointer rounded-2xl border p-3 transition-all select-none',
                      item.bought
                        ? 'border-emerald-500/50 bg-emerald-500/12 opacity-75'
                        : 'border-rose-500/30 bg-gradient-to-br from-rose-500/12 to-amber-500/8 hover:border-amber-400/60 hover:-translate-y-0.5'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full mt-1 shrink-0"
                        style={{ backgroundColor: item.colorTag || '#FBBF24' }}
                      />
                      <span
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black',
                          item.bought
                            ? 'bg-emerald-500 text-slate-950'
                            : 'border border-[var(--border-strong)] bg-[var(--surface)]/70 text-[var(--text-muted)]'
                        )}
                      >
                        {item.bought ? <Check className="h-3 w-3" /> : ''}
                      </span>
                    </div>
                    <div
                      className={cn(
                        'mt-2 font-extrabold text-sm leading-tight truncate',
                        item.bought && 'line-through opacity-70'
                      )}
                    >
                      {item.name}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{item.roomLabel}</span>
                      <span className="font-bold text-amber-400">
                        {item.isCountable ? `剩 ${item.quantity}${item.unit || ''}` : item.status}
                      </span>
                    </div>
                  </div>
                ))}

                {customShopping.map((item: CustomShoppingItem) => (
                  <div
                    key={item.id}
                    onClick={() => toggleCustomShopBought(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => e.key === 'Enter' && toggleCustomShopBought(item.id)}
                    className={cn(
                      'group relative cursor-pointer rounded-2xl border p-3 transition-all select-none',
                      item.bought
                        ? 'border-emerald-500/50 bg-emerald-500/12 opacity-75'
                        : 'border-sky-500/30 bg-gradient-to-br from-sky-500/12 to-violet-500/8 hover:border-sky-400/60 hover:-translate-y-0.5'
                    )}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-sky-400">
                        臨時
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteCustomShopItem(item.id);
                          }}
                          className="rounded-md p-0.5 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 hover:text-rose-400 transition"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                        <span
                          className={cn(
                            'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black',
                            item.bought
                              ? 'bg-emerald-500 text-slate-950'
                              : 'border border-[var(--border-strong)] bg-[var(--surface)]/70'
                          )}
                        >
                          {item.bought ? <Check className="h-3 w-3" /> : ''}
                        </span>
                      </div>
                    </div>
                    <div
                      className={cn(
                        'mt-2 font-extrabold text-sm leading-tight truncate',
                        item.bought && 'line-through opacity-70'
                      )}
                    >
                      {item.name}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span className="truncate">{item.note || item.createdBy}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCheckoutState({
                            open: true,
                            mode: 'custom',
                            ids: [item.id],
                            title: `結帳「${item.name}」`,
                            summary: item.name,
                          });
                        }}
                        className="shrink-0 font-bold text-emerald-400 hover:underline"
                      >
                        結帳
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* ── ANYLIST COMPACT CHECKLIST VIEW ── */
            <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/50 overflow-hidden">
              {stats.lowStock.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleInventoryBought(item.id)}
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition',
                      item.bought
                        ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                        : 'border-[var(--border-strong)] bg-[var(--surface)]'
                    )}
                  >
                    {item.bought && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className={cn('text-sm font-bold truncate', item.bought && 'line-through opacity-50')}>
                      {item.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {item.roomLabel} · {item.isCountable ? `剩 ${item.quantity}` : item.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCheckoutState({
                        open: true,
                        mode: 'inventory',
                        ids: [item.id],
                        title: `補貨「${item.name}」`,
                        summary: item.name,
                      })
                    }
                    className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition"
                  >
                    補貨
                  </button>
                </div>
              ))}

              {customShopping.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-3.5 py-2.5">
                  <button
                    type="button"
                    onClick={() => toggleCustomShopBought(item.id)}
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition',
                      item.bought
                        ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                        : 'border-[var(--border-strong)] bg-[var(--surface)]'
                    )}
                  >
                    {item.bought && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className={cn('text-sm font-bold truncate', item.bought && 'line-through opacity-50')}>
                      {item.name}
                    </div>
                    <div className="text-[11px] text-sky-400">臨時待購 {item.note ? `· ${item.note}` : ''}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCheckoutState({
                        open: true,
                        mode: 'custom',
                        ids: [item.id],
                        title: `結帳「${item.name}」`,
                        summary: item.name,
                      })
                    }
                    className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-400 hover:bg-sky-500 hover:text-slate-950 transition"
                  >
                    結帳
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCustomShopItem(item.id)}
                    className="rounded-lg p-1.5 text-[var(--text-muted)] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Batch Restock CTA */}
          {stats.shoppingTotal > 0 && (
            <button
              type="button"
              onClick={handleOpenRestockAll}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 py-3 text-xs sm:text-sm font-extrabold text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition-all"
            >
              <RefreshCw className="h-4 w-4" />
              {stats.checkedCount > 0
                ? `一鍵補貨已勾選項目（${stats.checkedCount} 項）並記帳`
                : `一鍵補貨全部待購（${stats.lowStock.length} 項）並記帳`}
            </button>
          )}
        </section>

        {/* ─── RIGHT: SMART PANTRY / ROOM INVENTORY ─── */}
        <section className="xl:col-span-7 min-w-0 space-y-3.5">
          {/* Search + Sort Bar */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜尋物品名稱、區域、備註…"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] pl-10 pr-9 py-2.5 text-sm font-medium focus:border-emerald-400 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-muted)] focus:border-emerald-400 focus:outline-none"
            >
              <option value="custom">排序：自訂順序</option>
              <option value="expiry">排序：效期最緊急</option>
              <option value="stock">排序：庫存最少</option>
            </select>
          </div>

          {/* Room Filter Pills */}
          <div className="flex items-center gap-2">
            <div className="flex flex-1 gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveRoom('all')}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition',
                  activeRoom === 'all'
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                )}
              >
                <span>🏠 全部</span>
                <span className="opacity-70">{roomCounts.all || 0}</span>
              </button>
              {rooms.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveRoom(r.id)}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition',
                    activeRoom === r.id
                      ? 'border-[var(--text)] bg-[var(--surface-3)] text-[var(--text)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  )}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
                  <span>{r.label}</span>
                  <span className="opacity-60">{roomCounts[r.id] || 0}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRoomMgmtOpen(true)}
              title="管理分類"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <Settings2 className="h-4 w-4" />
            </button>
          </div>

          {/* Active Status Filter Banner */}
          {statusFilter !== 'all' && (
            <div className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-400">
              <span>
                篩選中：
                {statusFilter === 'low'
                  ? '低庫存物品'
                  : statusFilter === 'soon'
                  ? '7 天內即將到期'
                  : '已過期物品'}
              </span>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="underline hover:text-amber-300"
              >
                顯示全部
              </button>
            </div>
          )}

          {/* Inventory List */}
          {filteredInventory.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/50 py-14 text-center space-y-2">
              <Package className="h-10 w-10 mx-auto text-[var(--text-muted)] opacity-40" />
              <div className="text-sm font-bold">沒有符合條件的庫存物品</div>
              <p className="text-xs text-[var(--text-muted)]">點擊右上角「新增物品」建立你的第一筆家庭庫存</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredInventory.map((item, idx) => {
                const expiry = getExpiryInfo(item.expiryDate);
                const low = isItemLowStock(item);
                const out = isItemOutOfStock(item);
                const stockRatio = item.isCountable
                  ? Math.min(100, Math.round((item.quantity / Math.max(1, (item.alertQty || 1) * 3)) * 100))
                  : item.status === '充足'
                  ? 100
                  : item.status === '快沒了'
                  ? 35
                  : 0;

                return (
                  <div
                    key={item.id}
                    className={cn(
                      'group rounded-2xl border bg-[var(--surface)] p-3.5 transition-all hover:border-[var(--border-strong)]',
                      expiry.state === 'expired'
                        ? 'border-rose-500/45'
                        : out
                        ? 'border-rose-500/35'
                        : low
                        ? 'border-amber-500/35'
                        : 'border-[var(--border)]'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      {/* Reorder buttons (only in custom sort) */}
                      {sortMode === 'custom' && (
                        <div className="hidden sm:flex flex-col gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => reorderInventoryItem(item.id, 'up', visibleIds)}
                            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] disabled:opacity-20"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === filteredInventory.length - 1}
                            onClick={() => reorderInventoryItem(item.id, 'down', visibleIds)}
                            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] disabled:opacity-20"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      {/* Main Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.colorTag || '#94A3B8' }}
                          />
                          <span className="font-extrabold text-sm text-[var(--text)] truncate">
                            {item.name}
                          </span>
                          <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                            {item.roomLabel}
                          </span>
                          {expiry.state !== 'none' && (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                                expiry.state === 'expired'
                                  ? 'bg-rose-500/20 text-rose-400'
                                  : expiry.state === 'soon'
                                  ? 'bg-orange-500/20 text-orange-400'
                                  : 'bg-emerald-500/15 text-emerald-400'
                              )}
                            >
                              <Clock className="h-2.5 w-2.5" />
                              {expiry.label}
                            </span>
                          )}
                        </div>

                        {/* Stock health micro-bar + metadata */}
                        <div className="mt-2 flex items-center gap-3">
                          <div className="h-1.5 w-24 rounded-full bg-[var(--surface-3)] overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all duration-300',
                                out ? 'bg-rose-500' : low ? 'bg-amber-400' : 'bg-emerald-400'
                              )}
                              style={{ width: `${stockRatio}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {item.isCountable
                              ? `警戒 ≤ ${item.alertQty ?? 1}${item.unit || ''}`
                              : '點擊右側切換狀態'}
                            {item.purchaseDate ? ` · 購於 ${item.purchaseDate}` : ''}
                          </span>
                        </div>

                        {item.memo && (
                          <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-400">
                            💡 {item.memo}
                          </div>
                        )}
                      </div>

                      {/* Right Controls: Stepper / Status + Quick Actions */}
                      <div className="flex items-center gap-2 shrink-0">
                        {item.isCountable ? (
                          <div className="flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] p-1">
                            <button
                              type="button"
                              onClick={() => updateInventoryQty(item.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-3)] text-[var(--text)] hover:bg-rose-500/20 hover:text-rose-400 transition"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="min-w-[28px] text-center text-sm font-black">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateInventoryQty(item.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => cycleInventoryStatus(item.id)}
                            className={cn(
                              'rounded-full border px-3 py-1.5 text-xs font-extrabold transition',
                              item.status === '充足'
                                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-400'
                                : item.status === '快沒了'
                                ? 'border-amber-500/35 bg-amber-500/15 text-amber-400'
                                : 'border-rose-500/35 bg-rose-500/15 text-rose-400'
                            )}
                          >
                            {item.status || '充足'}
                          </button>
                        )}

                        <div className="flex items-center gap-1">
                          {low && (
                            <button
                              type="button"
                              title="快速補貨"
                              onClick={() =>
                                setCheckoutState({
                                  open: true,
                                  mode: 'inventory',
                                  ids: [item.id],
                                  title: `補貨「${item.name}」`,
                                  summary: item.name,
                                })
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 transition"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="編輯"
                            onClick={() => {
                              setEditingItem(item);
                              setItemModalOpen(true);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/12 text-sky-400 hover:bg-sky-500 hover:text-slate-950 transition"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="刪除"
                            onClick={() => deleteInventoryItem(item.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/12 text-rose-400 hover:bg-rose-500 hover:text-white transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Modals */}
      <InventoryItemModal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        editingItem={editingItem}
      />
      <RoomMgmtModal open={roomMgmtOpen} onClose={() => setRoomMgmtOpen(false)} />
      <RestockCheckoutModal
        open={checkoutState.open}
        onClose={() => setCheckoutState((prev) => ({ ...prev, open: false }))}
        title={checkoutState.title}
        itemSummary={checkoutState.summary}
        onConfirm={handleConfirmCheckout}
      />
    </div>
  );
}
