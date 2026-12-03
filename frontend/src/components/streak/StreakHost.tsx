'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import Confetti from 'react-confetti';
import { useWindowSize } from 'react-use';
import { Snowflake } from 'lucide-react';
import { DAILY_MIN, MAX_FREEZES, dismissStreakEvent, settleStreak, useDayRollover, useInFocus, useStreak, type StreakEvent, type StreakView } from '@/lib/streak';
import { BLUE, ORANGE, StreakDialog, StreakFlame, WeekStrip, plural } from './StreakParts';
import { QUICK_PRACTICE } from './StreakBadge';

type Extended = Extract<StreakEvent, { kind: 'extended' }>;
type Frozen = Extract<StreakEvent, { kind: 'frozen' }>;

function message(ev: Extended): string {
  const n = ev.streak;
  if (n === 1) return `You started a streak! Answer ${DAILY_MIN} questions tomorrow to keep it going.`;
  if (ev.record) return `New personal best! You've never practiced this many days in a row.`;
  if (ev.milestone) return `${n} days in a row. That's a milestone. Keep the fire going!`;
  if (n < 7) return `Come back tomorrow to make it ${n + 1}.`;
  return `${plural(n, 'day')} of SAT practice in a row. Tomorrow makes ${n + 1}.`;
}

function Celebration({ ev, view, onClose }: { ev: Extended; view: StreakView; onClose: () => void }) {
  const { width, height } = useWindowSize();
  return (
    <StreakDialog label={`${ev.streak} day streak`} onClose={onClose}>
      {(ev.milestone || ev.record) && (
        <div className="fixed inset-0 pointer-events-none z-[61]">
          <Confetti width={width} height={height} recycle={false} numberOfPieces={350} colors={[ORANGE, '#ffc800', '#ff4b4b', BLUE, '#58cc02']} />
        </div>
      )}
      <div className="text-center pt-2">
        <div className="streak-pop w-fit mx-auto"><StreakFlame lit size={104} className="streak-flicker" /></div>
        <div className="streak-roll text-[64px] font-black leading-none mt-1 tabular-nums" style={{ color: ORANGE }}>{ev.streak}</div>
        <h2 className="text-2xl font-bold mt-1">day streak!</h2>
        <p className="text-[var(--bb-muted)] mt-2">{message(ev)}</p>
        <div className="mt-6"><WeekStrip view={view} animateToday /></div>
        {ev.freezesUsed > 0 && (
          <p className="mt-5 text-sm rounded-xl bg-[#ddf4ff] px-4 py-2.5 flex items-center gap-2 text-left" style={{ color: '#0a6a9e' }}>
            <Snowflake size={18} className="shrink-0" /> A Streak Freeze covered the {ev.freezesUsed === 1 ? 'day' : `${ev.freezesUsed} days`} you missed.
          </p>
        )}
        {ev.freezeEarned && (
          <p className="mt-5 text-sm rounded-xl bg-[#ddf4ff] px-4 py-2.5 flex items-center gap-2 text-left" style={{ color: '#0a6a9e' }}>
            <Snowflake size={18} className="shrink-0" /> You earned a Streak Freeze ({view.freezes}/{MAX_FREEZES}). If you miss a day, it keeps your streak alive.
          </p>
        )}
        <button type="button" className="bb-primary w-full mt-6 !py-3 text-[16px]" onClick={onClose} autoFocus>Continue</button>
      </div>
    </StreakDialog>
  );
}

function FreezeNotice({ ev, view, onClose }: { ev: Frozen; view: StreakView; onClose: () => void }) {
  return (
    <StreakDialog label="Streak Freeze used" onClose={onClose}>
      <div className="text-center pt-2">
        <div className="streak-pop w-fit mx-auto rounded-full bg-[#ddf4ff] p-5"><Snowflake size={72} strokeWidth={2} style={{ color: BLUE }} /></div>
        <h2 className="text-2xl font-bold mt-4">Streak Freeze used</h2>
        <p className="text-[var(--bb-muted)] mt-2">
          You missed {ev.used === 1 ? 'a day' : `${ev.used} days`}, but your {ev.streak}-day streak is safe.{' '}
          {view.freezes ? `${plural(view.freezes, 'Streak Freeze')} left.` : 'That was your last Streak Freeze.'}
        </p>
        <div className="mt-6"><WeekStrip view={view} /></div>
        <div className="flex gap-3 mt-6">
          <button type="button" className="bb-secondary flex-1" onClick={onClose}>Later</button>
          <Link href={QUICK_PRACTICE} className="bb-primary flex-1" onClick={onClose}>Practice now</Link>
        </div>
      </div>
    </StreakDialog>
  );
}

// Gắn một lần ở layout: lưu/dùng freeze khi mở trang, sang ngày mới, và hiện màn chúc mừng
// khi không đang làm bài (đang làm bài thì đợi tới lúc xong).
export default function StreakHost() {
  const view = useStreak();
  const inFocus = useInFocus();
  useDayRollover();
  useEffect(() => { settleStreak(); }, []);

  const ev = view?.data.event;
  const stale = Boolean(ev && view && ev.day !== view.today);
  useEffect(() => { if (stale) dismissStreakEvent(); }, [stale]);

  if (!view || !ev || stale || inFocus) return null;
  return ev.kind === 'extended'
    ? <Celebration ev={ev} view={view} onClose={dismissStreakEvent} />
    : <FreezeNotice ev={ev} view={view} onClose={dismissStreakEvent} />;
}
