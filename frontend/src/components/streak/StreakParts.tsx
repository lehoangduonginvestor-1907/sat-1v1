'use client';

import React, { useEffect } from 'react';
import { Check, Flame, Snowflake } from 'lucide-react';
import type { StreakView } from '@/lib/streak';

export const ORANGE = '#ff9600';
export const BLUE = '#1cb0f6';

// Ngọn lửa: cam khi hôm nay đã giữ chuỗi, xám khi chưa
export function StreakFlame({ lit, size = 20, className = '' }: { lit: boolean; size?: number; className?: string }) {
  return (
    <Flame size={size} strokeWidth={1.6} className={className}
      style={{ color: lit ? ORANGE : '#c7c7c7', fill: lit ? '#ffc800' : '#e5e5e5' }} aria-hidden />
  );
}

const LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

// Bảy ngày của tuần này (Thứ Hai -> Chủ Nhật)
export function WeekStrip({ view, animateToday = false }: { view: StreakView; animateToday?: boolean }) {
  return (
    <div className="flex justify-center gap-2 sm:gap-3" aria-label="This week">
      {view.week.map((d, i) => {
        const isToday = d.key === view.today;
        const label = new Date(`${d.key}T12:00:00`).toLocaleDateString('en-US', { weekday: 'long' });
        const status = d.state === 'done' ? 'practiced' : d.state === 'frozen' ? 'Streak Freeze used' : d.state === 'today' ? 'not yet' : d.state === 'missed' ? 'missed' : '';
        return (
          <div key={d.key} className="flex flex-col items-center gap-1.5" title={status ? `${label}: ${status}` : label}>
            <span className="text-xs font-bold" style={{ color: isToday ? ORANGE : 'var(--bb-muted)' }}>{LABELS[i]}</span>
            {d.state === 'done' ? (
              <span className={`w-8 h-8 rounded-full flex items-center justify-center text-white ${isToday && animateToday ? 'streak-fill' : ''}`} style={{ background: ORANGE }}>
                <Check size={18} strokeWidth={3} />
              </span>
            ) : d.state === 'frozen' ? (
              <span className="w-8 h-8 rounded-full flex items-center justify-center bg-[#ddf4ff]" style={{ color: BLUE }}><Snowflake size={17} strokeWidth={2.4} /></span>
            ) : d.state === 'today' ? (
              <span className="w-8 h-8 rounded-full border-2 border-dashed" style={{ borderColor: ORANGE }} />
            ) : d.state === 'missed' ? (
              <span className="w-8 h-8 rounded-full bg-[#e5e5e5]" />
            ) : (
              <span className="w-8 h-8 rounded-full border-2 border-[#e5e5e5]" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// Khung hộp thoại dùng chung: Esc hoặc bấm ra ngoài để đóng
export function StreakDialog({ label, onClose, children, wide = false }: { label: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="bb-modal-backdrop" role="dialog" aria-modal="true" aria-label={label} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`bb-modal relative max-h-[calc(100dvh-32px)] overflow-y-auto ${wide ? '!w-[min(560px,100%)]' : '!w-[min(440px,100%)]'}`}>{children}</div>
    </div>
  );
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
