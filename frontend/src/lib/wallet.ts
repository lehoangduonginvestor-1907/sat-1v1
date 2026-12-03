import { useSyncExternalStore } from 'react';
import { getHistory, readRaw, useStored, write } from './storage';

// Ví gem: kiếm bằng cách học, tiêu ở /shop (Streak Freeze, sửa chuỗi, giao diện).
// Lưu trong trình duyệt như phần tiến độ còn lại.

export interface LedgerEntry { ts: number; amount: number; label: string; count: number }

export interface Wallet {
  balance: number;
  lifetime: number; // tổng đã kiếm
  ledger: LedgerEntry[]; // mới nhất trước
  owned: string[]; // id giao diện đã mua
  theme: string; // giao diện đang dùng
  awarded: string[]; // phần thưởng một lần đã nhận (bài học, trận, mốc streak...)
  pending: { amount: number; labels: string[] } | null; // vừa kiếm, chưa báo
}

export interface Earning { amount: number; label: string; key?: string }

export const DEFAULT_THEME = 'classic';
const LEDGER_MAX = 40;
const AWARDED_MAX = 400;
const MERGE_MS = 30 * 60_000; // gộp các dòng cùng loại trong 30 phút

export function emptyWallet(): Wallet {
  return { balance: 0, lifetime: 0, ledger: [], owned: [DEFAULT_THEME], theme: DEFAULT_THEME, awarded: [], pending: null };
}

function addLedger(ledger: LedgerEntry[], amount: number, label: string, now: number): LedgerEntry[] {
  const top = ledger[0];
  if (top && top.label === label && Math.sign(top.amount) === Math.sign(amount) && now - top.ts < MERGE_MS) {
    return [{ ...top, ts: now, amount: top.amount + amount, count: top.count + 1 }, ...ledger.slice(1)];
  }
  return [{ ts: now, amount, label, count: 1 }, ...ledger].slice(0, LEDGER_MAX);
}

// ---- Logic thuần ----

export function applyEarn(w: Wallet, items: Earning[], now: number): Wallet {
  let next = w;
  for (const it of items) {
    if (!(it.amount > 0) || (it.key && next.awarded.includes(it.key))) continue;
    const labels = next.pending?.labels ?? [];
    next = {
      ...next,
      balance: next.balance + it.amount,
      lifetime: next.lifetime + it.amount,
      ledger: addLedger(next.ledger, it.amount, it.label, now),
      awarded: it.key ? [...next.awarded, it.key].slice(-AWARDED_MAX) : next.awarded,
      pending: { amount: (next.pending?.amount ?? 0) + it.amount, labels: labels.includes(it.label) ? labels : [...labels, it.label] },
    };
  }
  return next;
}

export function applySpend(w: Wallet, amount: number, label: string, now: number): Wallet | null {
  if (amount > w.balance) return null;
  return { ...w, balance: w.balance - amount, ledger: addLedger(w.ledger, -amount, label, now) };
}

// ---- Thưởng ----

export const QUESTION_GEMS: Record<string, number> = { Easy: 2, Medium: 3, Hard: 5 };
export const DAILY_GOAL_GEMS = 10;
export const LESSON_CHECK_GEMS = 1;
export const LESSON_DONE_GEMS = 15;
export const MATCH_GEMS = { win: 15, draw: 8, loss: 4 };
export const WELCOME_CAP = 300;
export const milestoneGems = (streak: number) => Math.min(500, 5 + streak * 2);

// Lần đầu mở ví: quy đổi các câu đã làm đúng trước đây (có trần) để người dùng cũ không bắt đầu từ 0
function fromHistory(): Wallet {
  const w = emptyWallet();
  let amount = 0;
  for (const a of Object.values(getHistory())) if (a.correct || a.everCorrect) amount += QUESTION_GEMS[a.difficulty] ?? 2;
  amount = Math.min(amount, WELCOME_CAP);
  return amount ? applyEarn(w, [{ amount, label: 'Past practice', key: 'welcome' }], Date.now()) : w;
}

// ---- Lưu trữ ----

const KEY = 'sat_wallet_v1';
let cache: { raw: string | null; value: Wallet } | null = null;

function parse(raw: string | null): Wallet {
  if (!raw) return fromHistory();
  try {
    const v = JSON.parse(raw);
    const w = { ...emptyWallet(), ...v };
    if (!w.owned.includes(DEFAULT_THEME)) w.owned = [DEFAULT_THEME, ...w.owned];
    return w;
  } catch {
    return emptyWallet();
  }
}

export function getWallet(): Wallet {
  const raw = readRaw(KEY);
  if (!cache || raw !== cache.raw) cache = { raw, value: parse(raw) };
  return cache.value;
}

export const useWallet = () => useStored(getWallet);

function update(fn: (w: Wallet) => Wallet | null): boolean {
  const cur = getWallet();
  const next = fn(cur);
  if (!next) return false;
  if (next !== cur || readRaw(KEY) === null) write(KEY, JSON.stringify(next));
  return true;
}

export const saveWallet = () => update(w => w);

export function earn(items: Earning[]) {
  update(w => applyEarn(w, items, Date.now()));
}

// false = không đủ gem
export function spend(amount: number, label: string): boolean {
  return update(w => applySpend(w, amount, label, Date.now()));
}

export function setOwnedTheme(id: string, equip: boolean) {
  update(w => ({ ...w, owned: w.owned.includes(id) ? w.owned : [...w.owned, id], theme: equip ? id : w.theme }));
}

export function equipTheme(id: string) {
  update(w => (w.owned.includes(id) && w.theme !== id ? { ...w, theme: id } : w));
}

export function clearPending() {
  update(w => (w.pending ? { ...w, pending: null } : w));
}

// ---- Xem thử giao diện ở shop (không lưu) ----

let preview: string | null = null;
const previewListeners = new Set<() => void>();

export function setPreviewTheme(id: string | null) {
  preview = id;
  previewListeners.forEach(l => l());
}

export function usePreviewTheme(): string | null {
  return useSyncExternalStore(
    l => { previewListeners.add(l); return () => previewListeners.delete(l); },
    () => preview,
    () => null,
  );
}
