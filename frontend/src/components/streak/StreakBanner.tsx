'use client';

import React from 'react';
import Link from 'next/link';
import { DAILY_MIN, useStreak } from '@/lib/streak';
import { ORANGE, StreakFlame, plural } from './StreakParts';
import { QUICK_PRACTICE, QUICK_PRACTICE_MATH } from './StreakBadge';

// Nhắc trên trang chủ khi hôm nay chưa giữ chuỗi
export default function StreakBanner() {
  const view = useStreak();
  if (!view || view.doneToday) return null;
  const left = DAILY_MIN - view.todayCount;
  const title = view.atRisk
    ? `Your ${view.current}-day streak is on the line`
    : view.lost
    ? `Your ${view.lost}-day streak ended`
    : 'Start a streak today';
  const body = view.atRisk
    ? `Answer ${plural(left, 'more question')} today to keep it. ${view.freezes ? `You have ${plural(view.freezes, 'Streak Freeze')} as backup.` : 'You have no Streak Freeze left, so don’t skip today.'}`
    : `Answer ${plural(left, view.todayCount ? 'more question' : 'question')} today${view.lost ? ' to start a new one' : ''}. Practice every day to build it up.`;

  return (
    <section className="bg-white rounded-xl shadow-[0_2px_12px_rgb(0_0_0/0.1)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 border-l-[6px]"
      style={{ borderLeftColor: view.atRisk ? ORANGE : '#e5e5e5' }}>
      <div className="flex items-center gap-4 flex-1 min-w-0">
        <StreakFlame lit={false} size={44} className="shrink-0" />
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{title}</h2>
          <p className="text-[var(--bb-muted)] text-[15px]">
            {body}
            {view.repair && !view.atRisk && <> <Link href="/shop" className="font-semibold text-[var(--bb-blue)] hover:underline">Or repair your {view.repair.streak}-day streak in the Shop.</Link></>}
          </p>
          <div className="flex items-center gap-2 mt-2" aria-label={`${view.todayCount} of ${DAILY_MIN} questions today`}>
            <div className="h-2.5 w-40 rounded-full bg-[#e5e5e5] overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${(view.todayCount / DAILY_MIN) * 100}%`, background: ORANGE }} />
            </div>
            <span className="text-xs font-semibold text-[var(--bb-muted)] tabular-nums">{view.todayCount}/{DAILY_MIN} today</span>
          </div>
        </div>
      </div>
      <div className="flex gap-2 shrink-0">
        <Link href={QUICK_PRACTICE_MATH} className="bb-secondary !px-4">Quick Math</Link>
        <Link href={QUICK_PRACTICE} className="bb-primary !px-4">Quick Reading &amp; Writing</Link>
      </div>
    </section>
  );
}
