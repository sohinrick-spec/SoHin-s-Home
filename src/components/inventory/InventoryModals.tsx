'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { getLocalDateString } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import type { InventoryItem, NonCountableStatus } from '@/types/home';

/* ═══ ADD / EDIT INVENTORY ITEM MODAL ═══ */

interface ItemModalProps {
  open: boolean;
  onClose: () => void;
  editingItem: InventoryItem | null;
}

export function InventoryItemModal({ open, onClose, editingItem }: ItemModalProps) {
  const { rooms, addCustomRoom, saveInventoryItem } = useHome();

  const [name, setName] = useState('');
  const [isCountable, setIsCountable] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [alertQty, setAlertQty] = useState(1);
  const [unit, setUnit] = useState('');
  const [status, setStatus] = useState<NonCountableStatus>('充足');
  const [expiryDate, setExpiryDate] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(getLocalDateString());
  const [memo, setMemo] = useState('');
  const [roomId, setRoomId] = useState(rooms[0]?.id || 'room_living');
  const [newRoomLabel, setNewRoomLabel] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingItem) {
      setName(editingItem.name);
      setIsCountable(editingItem.isCountable);
      setQuantity(editingItem.quantity ?? 1);
      setAlertQty(editingItem.alertQty ?? 1);
      setUnit(editingItem.unit || '');
      setStatus((editingItem.status as NonCountableStatus) || '充足');
      setExpiryDate(editingItem.expiryDate || '');
      setPurchaseDate(editingItem.purchaseDate || '');
      setMemo(editingItem.memo || '');
      setRoomId(editingItem.roomId || rooms[0]?.id || 'room_living');
    } else {
      setName('');
      setIsCountable(true);
      setQuantity(1);
      setAlertQty(1);
      setUnit('');
      setStatus('充足');
      setExpiryDate('');
      setPurchaseDate(getLocalDateString());
      setMemo('');
      setRoomId(rooms[0]?.id || 'room_living');
    }
    setNewRoomLabel('');
  }, [open, editingItem, rooms]);

  const setQuickExpiry = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setExpiryDate(getLocalDateString(d));
  };

  const handleAddInlineRoom = () => {
    if (!newRoomLabel.trim()) return;
    const created = addCustomRoom(newRoomLabel.trim());
    setRoomId(created.id);
    setNewRoomLabel('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const room = rooms.find((r) => r.id === roomId) || rooms[0];
      await saveInventoryItem(
        {
          name: name.trim(),
          isCountable,
          status: isCountable ? '' : status,
          quantity: isCountable ? Math.max(0, quantity) : 0,
          alertQty: isCountable ? Math.max(0, alertQty) : 1,
          unit: unit.trim(),
          expiryDate,
          purchaseDate,
          memo: memo.trim(),
          colorTag: room.color,
          roomId: room.id,
          roomLabel: room.label,
          bought: editingItem?.bought || false,
          order: editingItem?.order,
        },
        editingItem?.id
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingItem ? '編輯庫存物品' : '新增庫存物品'}
      subtitle="追蹤數量、低庫存門檻與有效期限，自動同步至待購清單"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">物品名稱 *</label>
          <input
            type="text"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：鮮奶、滾筒衛生紙、洗碗精"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm font-semibold focus:border-emerald-400 focus:outline-none"
          />
        </div>

        {/* Countable vs Status */}
        <div>
          <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">計算方式</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setIsCountable(true)}
              className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                isCountable
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                  : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]'
              }`}
            >
              🔢 數量計數（如：3 瓶）
            </button>
            <button
              type="button"
              onClick={() => setIsCountable(false)}
              className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                !isCountable
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                  : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]'
              }`}
            >
              🟢 狀態切換（充足 / 快沒了）
            </button>
          </div>
        </div>

        {isCountable ? (
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">目前數量</label>
              <input
                type="number"
                min={0}
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 0)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-bold text-center focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">補貨提醒 ≤</label>
              <input
                type="number"
                min={0}
                value={alertQty}
                onChange={(e) => setAlertQty(parseInt(e.target.value, 10) || 0)}
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm font-bold text-center focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">單位（選填）</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="瓶 / 包 / 盒"
                className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm text-center focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>
        ) : (
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">目前庫存狀態</label>
            <div className="grid grid-cols-3 gap-2">
              {(['充足', '快沒了', '沒了'] as NonCountableStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    status === st
                      ? st === '充足'
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                        : st === '快沒了'
                        ? 'border-amber-500/60 bg-amber-500/15 text-amber-400'
                        : 'border-rose-500/60 bg-rose-500/15 text-rose-400'
                      : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Room / Location Picker */}
        <div>
          <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5">存放位置 / 分類</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRoomId(r.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  roomId === r.id
                    ? 'border-[var(--text)] bg-[var(--surface-3)] text-[var(--text)]'
                    : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: r.color }} />
                {r.icon && <span>{r.icon}</span>}
                <span>{r.label}</span>
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newRoomLabel}
              onChange={(e) => setNewRoomLabel(e.target.value)}
              placeholder="新增自訂區域（如：陽台、儲藏室）"
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={!newRoomLabel.trim()}
              onClick={handleAddInlineRoom}
              className="rounded-xl bg-[var(--surface-3)] px-3 py-1.5 text-xs font-bold hover:bg-emerald-500/20 hover:text-emerald-400 disabled:opacity-40"
            >
              + 新增
            </button>
          </div>
        </div>

        {/* Expiry Date & Purchase Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-[var(--text-muted)] flex items-center gap-1">
                <Calendar className="h-3 w-3" /> 有效期限
              </label>
              {expiryDate && (
                <button
                  type="button"
                  onClick={() => setExpiryDate('')}
                  className="text-[10px] text-[var(--text-muted)] hover:text-rose-400"
                >
                  清除
                </button>
              )}
            </div>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs font-semibold focus:border-emerald-400 focus:outline-none"
            />
            <div className="flex gap-1 mt-1.5">
              {[
                { label: '+7天', days: 7 },
                { label: '+30天', days: 30 },
                { label: '+90天', days: 90 },
                { label: '+1年', days: 365 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setQuickExpiry(p.days)}
                  className="flex-1 rounded-lg bg-[var(--surface-2)] py-1 text-[10px] font-bold text-[var(--text-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--text)]"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">購買 / 補貨日期</label>
            <input
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs font-semibold focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Memo */}
        <div>
          <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">備註 / 購買品牌提示</label>
          <input
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="例如：好市多買比較划算、無糖口味"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2 text-xs focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] py-2.5 text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
          >
            {saving ? '儲存中…' : editingItem ? '更新物品' : '儲存物品'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ═══ RESTOCK & OPTIONAL EXPENSE CHECKOUT MODAL ═══ */

interface RestockCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  itemSummary: string;
  onConfirm: (amount?: number, note?: string) => Promise<void>;
}

export function RestockCheckoutModal({
  open,
  onClose,
  title,
  itemSummary,
  onConfirm,
}: RestockCheckoutModalProps) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setAmount('');
      setNote(itemSummary);
    }
  }, [open, itemSummary]);

  const handleConfirm = async (withExpense: boolean) => {
    setSubmitting(true);
    try {
      const parsed = withExpense ? parseFloat(amount) : undefined;
      await onConfirm(parsed && parsed > 0 ? parsed : undefined, note);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle="補貨完成後可順便寫入每日記帳並自動完成「補充物資」家務" maxWidth="sm">
      <div className="space-y-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs text-[var(--text-muted)]">
          <div className="font-bold text-[var(--text)] mb-0.5">本次採買清單</div>
          <div className="line-clamp-2">{itemSummary}</div>
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">花費金額（選填）</label>
          <input
            type="number"
            inputMode="decimal"
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="輸入總花費（例如：450）"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2.5 text-base font-extrabold focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-[var(--text-muted)] mb-1">記帳備註</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="補貨採買"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2 text-xs focus:border-emerald-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            disabled={submitting || !amount || parseFloat(amount) <= 0}
            onClick={() => handleConfirm(true)}
            className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
          >
            💰 補貨並記帳 {amount && parseFloat(amount) > 0 ? `$${parseFloat(amount).toLocaleString()}` : ''}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleConfirm(false)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] py-2.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            僅更新庫存，略過記帳
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ═══ ROOM MANAGEMENT MODAL ═══ */

export function RoomMgmtModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { rooms, addCustomRoom, renameCustomRoom, deleteCustomRoom } = useHome();
  const [newLabel, setNewLabel] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');

  return (
    <Modal open={open} onClose={onClose} title="管理庫存分類與區域" subtitle="自訂家庭收納區域，刪除分類時物品會安全移至「其他」" maxWidth="sm">
      <div className="space-y-3">
        <div className="space-y-1.5">
          {rooms.map((r) => (
            <div
              key={r.id}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2"
            >
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
              {editingId === r.id ? (
                <div className="flex flex-1 items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    className="flex-1 rounded-lg border border-emerald-500/60 bg-[var(--surface)] px-2 py-1 text-xs font-bold focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await renameCustomRoom(r.id, editValue);
                      setEditingId(null);
                    }}
                    className="rounded-lg bg-emerald-500 p-1.5 text-slate-950"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <span className="flex-1 text-xs font-bold">
                    {r.icon ? `${r.icon} ` : ''}
                    {r.label}
                  </span>
                  {r.isCustom ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(r.id);
                          setEditValue(r.label);
                        }}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--text)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCustomRoom(r.id)}
                        className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[10px] text-[var(--text-muted)]">預設</span>
                  )}
                </>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newLabel.trim()) return;
            addCustomRoom(newLabel.trim());
            setNewLabel('');
          }}
          className="flex gap-2 pt-2 border-t border-[var(--border)]"
        >
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="新增分類（如：書房、車庫）"
            className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-xs focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newLabel.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> 新增
          </button>
        </form>
      </div>
    </Modal>
  );
}
