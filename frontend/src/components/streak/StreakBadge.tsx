'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Snowflake, Trophy, Target, X } from 'lucide-react';
import { DAILY_MIN, FREEZE_EVERY, MAX_FREEZES, dayKey, daysBetween, isActive, shiftDay, useStreak, weekStart, type StreakView } from '@/lib/streak';
import { BLUE, ORANGE, StreakDialog, StreakFlame, WeekStrip, plural } from './StreakParts';

export const QUICK_PRACTICE = `/practice?preset=quick&subject=Verbal`;
export const QUICK_PRACTICE_MATH = `/practice?preset=quick&subject=Math`;

// Lịch một tháng: ngày giữ chuỗi (cam), ngày freeze (xanh), hôm nay (viền)
function MonthCalendar({ view }: { view: StreakView }) {
  const [offset, setOffset] = useState(0);
  const [ty, tm] = view.today.split('-').map(Number);
  const first = new Date(ty, tm - 1 + offset, 1);
  const firstKey = dayKey(first);
  const start = weekStart(firstKey);
  const inMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = daysBetween(start, firstKey);
  const cells = Math.ceil((lead + inMonth) / 7) * 7;
  const earliest = Object.keys(view.data.days).sort()[0] ?? view.today;
  const canBack = firstKey.slice(0, 7) > earliest.slice(0, 7); // không lùi quá tháng có dữ liệu đầu tiên
  const practiced = Array.from({ length: inMonth }, (_, i) => shiftDay(firstKey, i)).filter(k => isActive(view.data, k)).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <button type="button" onClick={() => setOffset(o => o - 1)} disabled={!canBack} aria-label="Previous month"
          className="p-1.5 rounded-full hover:bg-[#f2f2f2] disabled:opacity-30"><ChevronLeft size={20} /></button>
        <div className="text-center">
          <div className="font-bold">{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
          <div className="text-xs text-[var(--bb-muted)]">{plural(practiced, 'day')} practiced</div>
        </div>
        <button type="button" onClick={() => setOffset(o => o + 1)} disabled={offset >= 0} aria-label="Next month"
          className="p-1.5 rounded-full hover:bg-[#f2f2f2] disabled:opacity-30"><ChevronRight size={20} /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-sm">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(d => <div key={d} className="text-xs font-bold text-[var(--bb-muted)] py-1">{d}</div>)}
        {Array.from({ length: cells }, (_, i) => {
          const key = shiftDay(start, i);
          const n = i - lead + 1;
          if (n < 1 || n > inMonth) return <div key={key} />;
          const done = isActive(view.data, key);
          const frozen = !done && view.data.frozen.includes(key);
          const isToday = key === view.today;
          const count = view.data.days[key] ?? 0;
          return (
            <div key={key} className="flex justify-center">
              <span
                title={done ? `${count} questions` : frozen ? 'Streak Freeze used' : count ? `${count}/${DAILY_MIN} questions` : undefined}
                className={`w-8 h-8 rounded-full flex items-center justify-center tabular-nums ${done ? 'text-white font-bold' : frozen ? 'font-bold bg-[#ddf4ff]' : key > view.today ? 'text-[#c4c4c4]' : ''}`}
                style={{ background: done ? ORANGE : undefined, color: frozen ? BLUE : undefined, boxShadow: isToday && !done ? `inset 0 0 0 2px ${ORANGE}` : undefined }}>
                {n}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function StreakPanel({ view, onClose }: { view: StreakView; onClose: () => void }) {
  const left = Math.max(0, DAILY_MIN - view.todayCount);
  const status = view.doneToday
    ? `You've extended your streak today (${plural(view.todayCount, 'question')}).`
    : view.current
    ? `Answer ${plural(left, 'more question')} today to keep it.`
    : view.lost
    ? `Your ${view.lost}-day streak ended. Answer ${plural(left, 'question')} today to start a new one.`
    : `Answer ${plural(left, 'question')} today to start a streak.`;

  return (
    <StreakDialog label="Your streak" onClose={onClose} wide>
      <button type="button" onClick={onClose} className="absolute top-4 right-4 text-[var(--bb-muted)]" aria-label="Close"><X size={22} /></button>
      <div className="flex items-center gap-4 pr-8">
        <StreakFlame lit={view.doneToday} size={56} className={view.doneToday ? 'streak-flicker' : ''} />
        <div>
          <div className="text-[34px] font-black leading-none" style={{ color: view.current ? ORANGE : '#9a9a9a' }}>{view.current}</div>
          <div className="font-bold">day streak</div>
        </div>
      </div>
      <p className="mt-3 text-[15px]">{status}</p>
      {!view.doneToday && (
        <div className="mt-3" aria-label={`${view.todayCount} of ${DAILY_MIN} questions today`}>
          <div className="h-3 rounded-full bg-[#e5e5e5] overflow-hidden">
            <div className="h-full rounded-full transition-all" style={{ width: `${(Math.min(view.todayCount, DAILY_MIN) / DAILY_MIN) * 100}%`, background: ORANGE }} />
          </div>
          <div className="text-xs text-[var(--bb-muted)] mt-1">{Math.min(view.todayCount, DAILY_MIN)}/{DAILY_MIN} questions today</div>
        </div>
      )}

      {view.repair && (
        <Link href="/shop" onClick={onClose}
          className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-[#fff1dc] px-4 py-3 text-[15px] font-semibold hover:brightness-95">
          <span>Your {view.repair.streak}-day streak can still be repaired.</span>
          <span className="shrink-0" style={{ color: '#b45309' }}>Repair in the Shop →</span>
        </Link>
      )}

      <div className="mt-5"><WeekStrip view={view} /></div>

      <div className="grid grid-cols-3 gap-2 mt-6 text-center">
        <div className="border border-[#e5e5e5] rounded-xl p-3">
          <Trophy size={18} className="mx-auto mb-1 text-[#d4a000]" />
          <div className="text-xl font-bold">{view.longest}</div>
          <div className="text-xs text-[var(--bb-muted)]">longest streak</div>
        </div>
        <div className="border border-[#e5e5e5] rounded-xl p-3">
          <Snowflake size={18} className="mx-auto mb-1" style={{ color: BLUE }} />
          <div className="text-xl font-bold">{view.freezes}<span className="text-sm text-[var(--bb-muted)] font-semibold">/{MAX_FREEZES}</span></div>
          <div className="text-xs text-[var(--bb-muted)]">Streak Freezes</div>
        </div>
        <div className="border border-[#e5e5e5] rounded-xl p-3">
          <Target size={18} className="mx-auto mb-1" style={{ color: ORANGE }} />
          <div className="text-xl font-bold">{view.nextMilestone ?? '—'}</div>
          <div className="text-xs text-[var(--bb-muted)]">{view.nextMilestone ? `next goal (${view.nextMilestone - view.current} to go)` : 'next goal'}</div>
        </div>
      </div>

      <div className="mt-6"><MonthCalendar view={view} /></div>

      <ul className="mt-5 text-[13px] text-[var(--bb-muted)] space-y-1 list-disc pl-4">
        <li>Answer {DAILY_MIN} questions in a day (practice, lesson checks or 1v1) to extend your streak. Days follow this device&apos;s clock.</li>
        <li>Every {FREEZE_EVERY} days in a row earns a Streak Freeze (you can hold {MAX_FREEZES}). Miss a day and one is used automatically, so your streak survives.</li>
        <li>Need a backup? Buy Streak Freezes with gems in the <Link href="/shop" onClick={onClose} className="font-semibold text-[var(--bb-blue)] hover:underline">Shop</Link>.</li>
        <li>Your streak is saved in this browser, like the rest of your progress.</li>
      </ul>

      {!view.doneToday && (
        <div className="flex flex-wrap justify-end gap-3 mt-5">
          <Link href={QUICK_PRACTICE_MATH} className="bb-secondary" onClick={onClose}>{DAILY_MIN} Math questions</Link>
          <Link href={QUICK_PRACTICE} className="bb-primary" onClick={onClose}>{DAILY_MIN} Reading &amp; Writing questions</Link>
        </div>
      )}
    </StreakDialog>
  );
}

// Huy hiệu ngọn lửa trên header; bấm để xem chi tiết
export default function StreakBadge({ className = '' }: { className?: string }) {
  const view = useStreak();
  const [open, setOpen] = useState(false);
  if (!view) return <span className={`w-12 ${className}`} />;
  const tip = view.doneToday ? `${view.current}-day streak. Done for today.` : view.current ? `${view.current}-day streak. Practice today to keep it.` : 'Start a streak today';
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title={tip} aria-label={`${tip} Open streak details.`}
        className={`flex items-center gap-1 rounded-full pl-1.5 pr-2.5 py-1 font-bold text-[16px] tabular-nums hover:bg-[#f2f2f2] ${className}`}>
        <StreakFlame lit={view.doneToday} size={22} />
        <span style={{ color: view.doneToday ? ORANGE : '#8a8a8a' }}>{view.current}</span>
      </button>
      {open && <StreakPanel view={view} onClose={() => setOpen(false)} />}
    </>
  );
}
