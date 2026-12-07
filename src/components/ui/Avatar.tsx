'use client';

import React from 'react';
import { cn, isEmojiString } from '@/lib/utils';

interface AvatarProps {
  name?: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-6 w-6 text-xs',
  sm: 'h-8 w-8 text-sm',
  md: 'h-10 w-10 text-base',
  lg: 'h-12 w-12 text-xl',
};

export function Avatar({ name = '我', avatarUrl, size = 'sm', className }: AvatarProps) {
  const isImage = Boolean(avatarUrl && (avatarUrl.startsWith('http') || avatarUrl.startsWith('data:')));
  const isEmoji = Boolean(avatarUrl && isEmojiString(avatarUrl));

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full overflow-hidden font-bold select-none ring-1 ring-[var(--border-strong)] bg-gradient-to-br from-emerald-500/25 via-sky-500/20 to-violet-500/25 text-[var(--text)]',
        SIZE_MAP[size],
        className
      )}
    >
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
      ) : isEmoji ? (
        <span className="leading-none">{avatarUrl}</span>
      ) : (
        <span className="leading-none">{(name || '?').slice(0, 1).toUpperCase()}</span>
      )}
    </div>
  );
}
