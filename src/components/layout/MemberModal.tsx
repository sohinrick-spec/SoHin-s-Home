'use client';

import React, { useRef, useState } from 'react';
import { Check, KeyRound, Lock, Plus, ShieldCheck, Trash2, Upload, UserCheck } from 'lucide-react';
import { useHome } from '@/context/HomeContext';
import { AVATAR_PRESETS } from '@/lib/constants';
import { Avatar } from '@/components/ui/Avatar';
import { Modal } from '@/components/ui/Modal';
import type { FamilyMember } from '@/types/home';

interface MemberModalProps {
  open: boolean;
  onClose: () => void;
}

export function MemberModal({ open, onClose }: MemberModalProps) {
  const {
    members,
    currentMemberId,
    switchMember,
    addMember,
    deleteMember,
    updateMemberAvatar,
    uploadMemberAvatarFile,
    setMemberPin,
  } = useHome();

  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('🌟');
  const [editingAvatarFor, setEditingAvatarFor] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // PIN verification modal state
  const [pinTarget, setPinTarget] = useState<FamilyMember | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // PIN configuration state
  const [configuringPinFor, setConfiguringPinFor] = useState<string | null>(null);
  const [newPinValue, setNewPinValue] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSelectMember = async (member: FamilyMember) => {
    if (member.id === currentMemberId) {
      onClose();
      return;
    }
    const result = await switchMember(member.id);
    if (!result.ok && result.error === 'PIN_REQUIRED') {
      setPinTarget(member);
      setPinInput('');
      setPinError('');
      return;
    }
    if (result.ok) onClose();
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTarget) return;
    const result = await switchMember(pinTarget.id, pinInput);
    if (result.ok) {
      setPinTarget(null);
      setPinInput('');
      onClose();
    } else {
      setPinError(result.error || 'PIN 碼錯誤');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await addMember(newName, newEmoji);
    setNewName('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingAvatarFor) return;
    setUploading(true);
    await uploadMemberAvatarFile(editingAvatarFor, file);
    setUploading(false);
    setEditingAvatarFor(null);
    e.target.value = '';
  };

  const handleSavePin = async (memberId: string) => {
    const ok = await setMemberPin(memberId, newPinValue.trim());
    if (ok) {
      setConfiguringPinFor(null);
      setNewPinValue('');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="家庭成員與個人檔案"
      subtitle="無縫切換成員視角，或為個人記帳與健身檔案設定選用 PIN 鎖"
      maxWidth="md"
    >
      {/* PIN Verification Sub-panel */}
      {pinTarget ? (
        <form onSubmit={handleVerifyPin} className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-[var(--surface-2)] p-4 border border-[var(--border)]">
            <Avatar name={pinTarget.name} avatarUrl={pinTarget.avatarUrl} size="md" />
            <div>
              <div className="text-sm font-bold flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-amber-400" />
                切換至「{pinTarget.name}」
              </div>
              <p className="text-xs text-[var(--text-muted)]">請輸入 4–6 位數 PIN 碼解鎖</p>
            </div>
          </div>

          <div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value.replace(/\D/g, ''));
                setPinError('');
              }}
              placeholder="輸入 PIN 碼"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-4 py-3 text-center text-xl font-bold tracking-[0.4em] focus:border-emerald-400 focus:outline-none"
            />
            {pinError && <p className="mt-1.5 text-xs text-rose-400 text-center">{pinError}</p>}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPinTarget(null)}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] py-2.5 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              返回
            </button>
            <button
              type="submit"
              disabled={pinInput.length < 4}
              className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              解鎖並切換
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          {/* Member list */}
          <div className="space-y-2">
            {members.map((m) => {
              const isCurrent = m.id === currentMemberId;
              const isEditingAvatar = editingAvatarFor === m.id;
              const isConfigPin = configuringPinFor === m.id;

              return (
                <div
                  key={m.id}
                  className={`rounded-2xl border transition-all ${
                    isCurrent
                      ? 'border-emerald-500/50 bg-emerald-500/8'
                      : 'border-[var(--border)] bg-[var(--surface-2)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center gap-3 p-3">
                    <button
                      type="button"
                      onClick={() => handleSelectMember(m)}
                      className="flex flex-1 items-center gap-3 text-left min-w-0"
                    >
                      <Avatar name={m.name} avatarUrl={m.avatarUrl} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm truncate">{m.name}</span>
                          {isCurrent && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                              <UserCheck className="h-3 w-3" /> 使用中
                            </span>
                          )}
                          {m.pinHash && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">
                              <Lock className="h-2.5 w-2.5" /> PIN
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {isCurrent ? '點擊右側可更換頭像或設定 PIN' : '點擊切換至此成員'}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAvatarFor(isEditingAvatar ? null : m.id);
                          setConfiguringPinFor(null);
                        }}
                        title="更換頭像"
                        className="rounded-xl p-2 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--text)]"
                      >
                        <Upload className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfiguringPinFor(isConfigPin ? null : m.id);
                          setEditingAvatarFor(null);
                          setNewPinValue('');
                        }}
                        title={m.pinHash ? '管理 PIN 鎖' : '設定選用 PIN 鎖'}
                        className={`rounded-xl p-2 text-xs hover:bg-[var(--surface-3)] ${
                          m.pinHash ? 'text-amber-400' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      {members.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteMember(m.id)}
                          title="刪除成員"
                          className="rounded-xl p-2 text-xs text-rose-400/80 hover:bg-rose-500/15 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Avatar editor */}
                  {isEditingAvatar && (
                    <div className="border-t border-[var(--border)] px-3 py-3 space-y-3 bg-[var(--surface)]/50 rounded-b-2xl">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[var(--text-muted)]">選擇表情符號或上傳相片</span>
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-400 hover:bg-sky-500/25"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          {uploading ? '上傳中…' : '上傳照片'}
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleFileChange}
                        />
                      </div>
                      <div className="grid grid-cols-8 gap-1.5">
                        {AVATAR_PRESETS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={async () => {
                              await updateMemberAvatar(m.id, em);
                              setEditingAvatarFor(null);
                            }}
                            className="flex h-9 items-center justify-center rounded-xl bg-[var(--surface-2)] text-lg hover:bg-[var(--surface-3)] hover:scale-110 transition"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PIN config panel */}
                  {isConfigPin && (
                    <div className="border-t border-[var(--border)] px-3 py-3 space-y-2.5 bg-[var(--surface)]/50 rounded-b-2xl">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-muted)]">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                        {m.pinHash ? '已啟用 PIN 保護（可更新或移除）' : '為此成員設定 4–6 位數選用 PIN 鎖'}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={6}
                          value={newPinValue}
                          onChange={(e) => setNewPinValue(e.target.value.replace(/\D/g, ''))}
                          placeholder="輸入 4-6 位數字"
                          className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm tracking-widest focus:border-emerald-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={newPinValue.length < 4}
                          onClick={() => handleSavePin(m.id)}
                          className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        {m.pinHash && (
                          <button
                            type="button"
                            onClick={async () => {
                              await setMemberPin(m.id, null);
                              setConfiguringPinFor(null);
                            }}
                            className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-400 hover:bg-rose-500/25"
                          >
                            移除
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add new member */}
          <form onSubmit={handleAddMember} className="pt-2 border-t border-[var(--border)] space-y-2.5">
            <div className="text-xs font-bold text-[var(--text-muted)]">新增家庭成員</div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const idx = AVATAR_PRESETS.indexOf(newEmoji);
                  setNewEmoji(AVATAR_PRESETS[(idx + 1) % AVATAR_PRESETS.length]);
                }}
                title="點擊切換頭像表情"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] text-lg hover:bg-[var(--surface-3)]"
              >
                {newEmoji}
              </button>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="輸入成員名稱（如：Sohin、媽媽）"
                className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3.5 py-2 text-sm focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3.5 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" /> 新增
              </button>
            </div>
          </form>
        </div>
      )}
    </Modal>
  );
}
