'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Eye, Flame, Snowflake } from 'lucide-react';
import HeaderStats, { GEM, GemIcon } from '@/components/rewards/GemBadge';
import { BLUE, ORANGE } from '@/components/streak/StreakParts';
import { DAILY_MIN, MAX_FREEZES, REPAIR_WINDOW, useStreak } from '@/lib/streak';
import { FREEZE_PRICE, REPAIR_PRICE, THEMES, buyFreeze, buyRepair, buyTheme, type BuyResult, type Theme } from '@/lib/shop';
import { DAILY_GOAL_GEMS, LESSON_CHECK_GEMS, LESSON_DONE_GEMS, MATCH_GEMS, QUESTION_GEMS, setPreviewTheme, usePreviewTheme, useWallet, type Wallet } from '@/lib/wallet';

const card = 'bg-white rounded-xl shadow-[0_2px_12px_rgb(0_0_0/0.1)]';

function Price({ amount }: { amount: number }) {
  return <span className="inline-flex items-center gap-1 font-bold tabular-nums" style={{ color: GEM }}><GemIcon size={16} />{amount}</span>;
}

// Nút mua hai bước: bấm lần đầu để hỏi lại, lần hai để mua
function BuyButton({ price, label, disabled, reason, onBuy }: { price: number; label: string; disabled?: boolean; reason?: string; onBuy: () => void }) {
  const [confirming, setConfirming] = useState(false);
  if (disabled) return <span className="text-sm text-[var(--bb-muted)]">{reason}</span>;
  if (!confirming) return <button type="button" className="bb-primary !px-5" onClick={() => setConfirming(true)}>{label}</button>;
  return (
    <span className="flex items-center gap-2">
      <button type="button" className="bb-secondary !px-4" onClick={() => setConfirming(false)}>Cancel</button>
      <button type="button" className="bb-primary !px-4" onClick={() => { setConfirming(false); onBuy(); }} autoFocus>
        Spend {price}
      </button>
    </span>
  );
}

// Ảnh thu nhỏ của giao diện: đặt data-theme ngay trên khung nên biến CSS chỉ áp trong khung
function ThemePreview({ id }: { id: string }) {
  return (
    <div data-theme={id} className="app-page h-32 rounded-t-xl overflow-hidden relative" style={{ backgroundAttachment: 'scroll' }} aria-hidden>
      <div className="bg-white h-6 flex items-center px-3 gap-2">
        <span className="h-2 w-10 rounded-full bg-[#d4d4d4]" />
        <span className="ml-auto h-2 w-6 rounded-full" style={{ background: ORANGE }} />
      </div>
      <div className="bb-dash" />
      <div className="px-3 pt-3">
        <div className="h-2.5 w-24 rounded-full mb-2.5" style={{ background: 'var(--page-ink)', opacity: 0.75 }} />
        <div className="bg-white rounded-lg p-2.5 shadow-[0_1px_6px_rgb(0_0_0/0.12)] flex items-center gap-2">
          <div className="flex-1 space-y-1.5">
            <div className="h-2 w-4/5 rounded-full bg-[#d4d4d4]" />
            <div className="h-2 w-3/5 rounded-full bg-[#e5e5e5]" />
          </div>
          <span className="h-5 w-14 rounded-full" style={{ background: 'var(--bb-blue)' }} />
        </div>
      </div>
    </div>
  );
}

function ThemeCard({ theme, wallet, previewing, onResult }: { theme: Theme; wallet: Wallet; previewing: boolean; onResult: (r: BuyResult, msg: string) => void }) {
  const owned = wallet.owned.includes(theme.id);
  const inUse = wallet.theme === theme.id;
  const short = theme.price - wallet.balance;
  return (
    <div className={`${card} flex flex-col ${inUse ? 'ring-2 ring-[var(--bb-blue)]' : ''}`}>
      <ThemePreview id={theme.id} />
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-[17px]">{theme.name}</h3>
          {owned ? <span className="text-xs font-bold text-[var(--bb-muted)] uppercase tracking-wide mt-1">{theme.price ? 'Owned' : 'Free'}</span> : <Price amount={theme.price} />}
        </div>
        <p className="text-sm text-[var(--bb-muted)] mt-1 flex-1">{theme.description}</p>
        <div className="flex items-center justify-between gap-2 mt-4 min-h-[40px]">
          {!inUse ? (
            <button type="button" onClick={() => setPreviewTheme(previewing ? null : theme.id)}
              className={`flex items-center gap-1.5 text-sm font-semibold ${previewing ? 'text-[var(--bb-blue)]' : 'text-[var(--bb-muted)]'} hover:underline`}>
              <Eye size={16} /> {previewing ? 'Stop preview' : 'Preview'}
            </button>
          ) : <span />}
          {inUse ? (
            <span className="flex items-center gap-1 text-sm font-bold text-[var(--bb-blue)]"><Check size={16} /> In use</span>
          ) : owned ? (
            <button type="button" className="bb-secondary !px-5" onClick={() => onResult(buyTheme(theme.id), `${theme.name} is on.`)}>Use</button>
          ) : (
            <BuyButton price={theme.price} label="Buy" disabled={short > 0} reason={`${short} more gems`}
              onBuy={() => onResult(buyTheme(theme.id), `${theme.name} is yours and now in use.`)} />
          )}
        </div>
      </div>
    </div>
  );
}

const formatWhen = (ts: number) => new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function ShopPage() {
  const wallet = useWallet();
  const streak = useStreak();
  const preview = usePreviewTheme();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Rời trang thì bỏ xem thử
  useEffect(() => () => setPreviewTheme(null), []);

  if (!wallet || !streak) return <div className="min-h-dvh app-page" />;

  const onResult = (r: BuyResult, success: string) => {
    if (r.ok) setPreviewTheme(null);
    setNotice(r.ok ? { ok: true, text: success } : { ok: false, text: r.error });
  };
  const fullFreezes = streak.freezes >= MAX_FREEZES;
  const repair = streak.repair;

  return (
    <div className="min-h-dvh app-page">
      <header className="bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-4">
          <Link href="/" className="flex items-center gap-1 font-semibold hover:underline"><ArrowLeft size={18} /> Home</Link>
          <span className="text-xl font-bold">Shop</span>
          <HeaderStats className="ml-auto" />
        </div>
        <div className="bb-dash" />
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <section className={`${card} p-6 sm:p-7 grid md:grid-cols-[auto_1fr] gap-6 md:gap-10 items-start`}>
          <div className="flex items-center gap-4">
            <GemIcon size={56} />
            <div>
              <div className="text-[40px] font-black leading-none tabular-nums" style={{ color: GEM }}>{wallet.balance}</div>
              <div className="font-semibold">gems</div>
              <div className="text-xs text-[var(--bb-muted)] mt-1">{wallet.lifetime} earned in total</div>
            </div>
          </div>
          <div>
            <h2 className="font-bold mb-2">How to earn gems</h2>
            <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
              <li>Get a question right for the first time: <b>{QUESTION_GEMS.Easy}</b> / <b>{QUESTION_GEMS.Medium}</b> / <b>{QUESTION_GEMS.Hard}</b> (Easy / Medium / Hard)</li>
              <li>Reach your daily goal ({DAILY_MIN} questions): <b>{DAILY_GOAL_GEMS}</b></li>
              <li>Streak milestones (3, 7, 14, 30… days): <b>11 to 500</b></li>
              <li>Finish a lesson&apos;s practice: <b>{LESSON_DONE_GEMS}</b> each lesson</li>
              <li>1v1 match: <b>{MATCH_GEMS.win}</b> win, <b>{MATCH_GEMS.draw}</b> draw, <b>{MATCH_GEMS.loss}</b> loss</li>
              <li>Lesson quick check right: <b>{LESSON_CHECK_GEMS}</b></li>
            </ul>
            <p className="text-xs text-[var(--bb-muted)] mt-2">Each question pays once. Redoing questions you already got right earns nothing, but fixing an old mistake does.</p>
          </div>
        </section>

        {notice && (
          <p role="status" className={`rounded-xl px-4 py-3 font-semibold ${notice.ok ? 'bg-[var(--bb-correct-soft)] text-[var(--bb-correct)]' : 'bg-[var(--bb-wrong-soft)] text-[var(--bb-wrong)]'}`}>{notice.text}</p>
        )}

        <section>
          <h2 className="text-xl font-bold mb-3">Streak</h2>
          <div className="grid md:grid-cols-2 gap-5">
            <div className={`${card} p-5 flex gap-4`}>
              <span className="w-14 h-14 rounded-2xl bg-[#ddf4ff] flex items-center justify-center shrink-0"><Snowflake size={30} style={{ color: BLUE }} /></span>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-[17px]">Streak Freeze</h3>
                  <Price amount={FREEZE_PRICE} />
                </div>
                <p className="text-sm text-[var(--bb-muted)] mt-1">Covers one missed day automatically, so your streak survives. You hold <b>{streak.freezes}/{MAX_FREEZES}</b>.</p>
                <div className="flex justify-end mt-3 min-h-[40px] items-center">
                  <BuyButton price={FREEZE_PRICE} label="Buy" disabled={fullFreezes || wallet.balance < FREEZE_PRICE}
                    reason={fullFreezes ? 'You hold the maximum' : `${FREEZE_PRICE - wallet.balance} more gems`}
                    onBuy={() => onResult(buyFreeze(), 'Streak Freeze added.')} />
                </div>
              </div>
            </div>

            <div className={`${card} p-5 flex gap-4`}>
              <span className="w-14 h-14 rounded-2xl bg-[#fff1dc] flex items-center justify-center shrink-0"><Flame size={30} style={{ color: ORANGE, fill: '#ffc800' }} /></span>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-[17px]">Streak Repair</h3>
                  <Price amount={REPAIR_PRICE} />
                </div>
                <p className="text-sm text-[var(--bb-muted)] mt-1">
                  {repair
                    ? <>Your <b>{repair.streak}-day streak</b> broke {repair.missed.length === 1 ? 'yesterday' : `${repair.missed.length} days ago`}. Bring it back.</>
                    : <>Lost a streak with no freeze left? You can buy it back here within {REPAIR_WINDOW} days.</>}
                </p>
                <div className="flex justify-end mt-3 min-h-[40px] items-center">
                  <BuyButton price={REPAIR_PRICE} label="Repair" disabled={!repair || wallet.balance < REPAIR_PRICE}
                    reason={!repair ? 'Nothing to repair' : `${REPAIR_PRICE - wallet.balance} more gems`}
                    onBuy={() => onResult(buyRepair(), `Your ${repair?.streak}-day streak is back.`)} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <h2 className="text-xl font-bold">Themes</h2>
            <p className="text-sm text-[var(--bb-muted)]">Themes change Home, Learn, Reports and the Arena. The test window always keeps the Bluebook look.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {THEMES.map(t => <ThemeCard key={t.id} theme={t} wallet={wallet} previewing={preview === t.id} onResult={onResult} />)}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">Recent activity</h2>
          <div className={`${card} divide-y divide-[#eee]`}>
            {wallet.ledger.length ? wallet.ledger.map((e, i) => (
              <div key={`${e.ts}-${i}`} className="flex items-center justify-between gap-4 px-5 py-3 text-[15px]">
                <div className="min-w-0">
                  <div className="font-semibold truncate">{e.label}{e.count > 1 && <span className="text-[var(--bb-muted)] font-normal"> ×{e.count}</span>}</div>
                  <div className="text-xs text-[var(--bb-muted)]">{formatWhen(e.ts)}</div>
                </div>
                <span className={`font-bold tabular-nums ${e.amount > 0 ? 'text-[var(--bb-correct)]' : 'text-[var(--bb-wrong)]'}`}>{e.amount > 0 ? '+' : '−'}{Math.abs(e.amount)}</span>
              </div>
            )) : <p className="px-5 py-4 text-[var(--bb-muted)]">Nothing yet. Answer questions to start earning.</p>}
          </div>
        </section>
      </main>
    </div>
  );
}
