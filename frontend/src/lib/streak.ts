import { useEffect, useSyncExternalStore } from 'react';
import { getHistory, notifyStored, readRaw, useStored, write } from './storage';

// Chuỗi ngày học (streak) kiểu Duolingo, lưu trong trình duyệt như phần tiến độ còn lại.
// - Một ngày "giữ chuỗi" khi làm đủ DAILY_MIN câu (luyện tập, câu hỏi nhanh trong bài học, trận 1v1).
// - Ngày tính theo giờ máy của người dùng.
// - Streak Freeze: tự dùng khi lỡ một ngày; tối đa MAX_FREEZES; được tặng 1 cái mỗi FREEZE_EVERY ngày liên tiếp.
//   Chỉ dùng khi đủ freeze để nối lại chuỗi (lỡ 3 ngày mà có 2 freeze thì chuỗi mất, freeze được giữ lại).
// - Ngày được freeze giữ hộ không cộng vào số ngày của chuỗi.

export const DAILY_MIN = 5;
export const MAX_FREEZES = 2;
export const FREEZE_EVERY = 7;
export const STARTING_FREEZES = 1;
export const REPAIR_WINDOW = 3; // mua lại chuỗi nếu lỡ không quá 3 ngày
export const MILESTONES = [3, 7, 14, 30, 50, 100, 150, 200, 250, 300, 365, 500, 750, 1000];

export type StreakEvent =
  | { kind: 'extended'; day: string; streak: number; freezeEarned: boolean; milestone: boolean; record: boolean; freezesUsed: number }
  | { kind: 'frozen'; day: string; used: number; streak: number };

export interface StreakData {
  days: Record<string, number>; // 'YYYY-MM-DD' -> số câu đã làm trong ngày
  frozen: string[]; // ngày được Streak Freeze giữ hộ
  freezes: number; // số freeze đang có
  longest: number;
  logged: string[]; // id các lần ghi đã tính (tránh tính trùng khi trang gửi lại kết quả trận)
  event: StreakEvent | null; // màn chúc mừng / thông báo chưa xem
}

export type DayState = 'done' | 'frozen' | 'missed' | 'today' | 'future';

export interface StreakView {
  data: StreakData;
  today: string;
  current: number;
  doneToday: boolean;
  todayCount: number; // số câu hôm nay
  atRisk: boolean; // đang có chuỗi nhưng hôm nay chưa đủ câu
  lost: number; // chuỗi vừa mất gần đây (0 = không có)
  longest: number;
  freezes: number;
  nextMilestone: number | null;
  week: { key: string; state: DayState }[]; // Thứ Hai -> Chủ Nhật của tuần này
  repair: Repair | null; // chuỗi vừa mất còn mua lại được
}

export interface Repair { streak: number; missed: string[] }

// ---- Ngày (giờ máy) ----

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parts(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number);
  return [y, m, d];
}

export function shiftDay(key: string, n: number): string {
  const [y, m, d] = parts(key);
  return dayKey(new Date(y, m - 1, d + n));
}

// Số ngày từ a đến b (b - a); tính theo UTC để giờ mùa hè không làm lệch
export function daysBetween(a: string, b: string): number {
  const [ya, ma, da] = parts(a);
  const [yb, mb, db] = parts(b);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86_400_000);
}

// Thứ Hai của tuần chứa ngày key
export function weekStart(key: string): string {
  const [y, m, d] = parts(key);
  const dow = (new Date(y, m - 1, d).getDay() + 6) % 7; // 0 = Thứ Hai
  return shiftDay(key, -dow);
}

// ---- Logic thuần (không đụng localStorage) ----

export function emptyStreak(): StreakData {
  return { days: {}, frozen: [], freezes: STARTING_FREEZES, longest: 0, logged: [], event: null };
}

export const isActive = (s: StreakData, day: string) => (s.days[day] ?? 0) >= DAILY_MIN;
const isFrozen = (s: StreakData, day: string) => s.frozen.includes(day);

// Số ngày của chuỗi kết thúc tại `day` (ngày freeze nối chuỗi nhưng không được tính)
export function streakEndingAt(s: StreakData, day: string): number {
  let count = 0;
  for (let d = day; ; d = shiftDay(d, -1)) {
    if (isActive(s, d)) count++;
    else if (!isFrozen(s, d)) break;
  }
  return count;
}

// Chuỗi dài nhất trong các chuỗi đã kết thúc trước chuỗi đang chứa `day`
function previousBest(s: StreakData, day: string): number {
  let start = day;
  while (isActive(s, shiftDay(start, -1)) || isFrozen(s, shiftDay(start, -1))) start = shiftDay(start, -1);
  let best = 0;
  for (const d of Object.keys(s.days)) if (d < start && isActive(s, d)) best = Math.max(best, streakEndingAt(s, d));
  return best;
}

// Ngày gần nhất trước `today` đã giữ chuỗi (học đủ hoặc được freeze)
function lastCoveredBefore(s: StreakData, today: string): string | null {
  let last: string | null = null;
  for (const d of [...Object.keys(s.days).filter(k => isActive(s, k)), ...s.frozen]) {
    if (d < today && (!last || d > last)) last = d;
  }
  return last;
}

// Dùng Streak Freeze cho những ngày đã lỡ, nếu đủ freeze để nối chuỗi tới hôm qua
export function settle(s: StreakData, today: string): StreakData {
  const last = lastCoveredBefore(s, today);
  if (!last) return s;
  const gap = daysBetween(last, today) - 1;
  if (gap <= 0 || gap > s.freezes) return s;
  const streak = streakEndingAt(s, last);
  if (!streak) return s;
  const missed = Array.from({ length: gap }, (_, i) => shiftDay(last, i + 1));
  return { ...s, frozen: [...s.frozen, ...missed], freezes: s.freezes - gap, event: { kind: 'frozen', day: today, used: gap, streak } };
}

// Chuỗi vừa đứt (freeze không đủ) mà còn mua lại được: ngày đã lỡ <= REPAIR_WINDOW.
// Áp dụng cả khi hôm nay đã học lại (chuỗi mới 1 ngày sẽ nối vào chuỗi cũ).
export function findRepair(data: StreakData, today: string): Repair | null {
  const s = settle(data, today);
  const last = lastCoveredBefore(s, today);
  if (!last) return null;
  const gap = daysBetween(last, today) - 1;
  if (gap < 1 || gap > REPAIR_WINDOW) return null;
  const streak = streakEndingAt(s, last);
  if (streak < 2) return null; // chuỗi 1 ngày không đáng sửa (cũng không hiện là "vừa mất")
  return { streak, missed: Array.from({ length: gap }, (_, i) => shiftDay(last, i + 1)) };
}

export function applyRepair(data: StreakData, today: string): StreakData {
  const r = findRepair(data, today);
  if (!r) return data;
  const s = settle(data, today);
  const next = { ...s, frozen: [...s.frozen, ...r.missed] };
  const current = streakEndingAt(next, isActive(next, today) ? today : shiftDay(today, -1));
  return { ...next, longest: Math.max(next.longest, current) };
}

// Ghi n câu vừa làm hôm nay
export function applyStudy(data: StreakData, today: string, n: number, id?: string): StreakData {
  if (!(n > 0) || (id && data.logged.includes(id))) return data;
  const s = settle(data, today);
  const before = s.days[today] ?? 0;
  const next: StreakData = {
    ...s,
    days: { ...s.days, [today]: before + n },
    logged: id ? [...s.logged, id].slice(-50) : s.logged,
  };
  if (before >= DAILY_MIN || before + n < DAILY_MIN) return next;

  // Hôm nay vừa đủ câu: chuỗi được nối thêm một ngày
  const streak = streakEndingAt(next, today);
  const freezeEarned = streak % FREEZE_EVERY === 0 && next.freezes < MAX_FREEZES;
  const freezesUsed = s.event?.kind === 'frozen' && s.event.day === today ? s.event.used : 0;
  return {
    ...next,
    freezes: next.freezes + (freezeEarned ? 1 : 0),
    longest: Math.max(next.longest, streak),
    event: {
      kind: 'extended', day: today, streak, freezeEarned, freezesUsed,
      milestone: MILESTONES.includes(streak),
      record: streak === previousBest(next, today) + 1 && streak > 3, // vừa vượt kỷ lục của các chuỗi trước
    },
  };
}

export function summarize(data: StreakData, today: string): StreakView {
  const s = settle(data, today);
  const doneToday = isActive(s, today);
  const current = streakEndingAt(s, doneToday ? today : shiftDay(today, -1));
  let lost = 0;
  if (!current) {
    const last = lastCoveredBefore(s, today);
    if (last && daysBetween(last, today) <= 7) lost = streakEndingAt(s, last);
  }
  const monday = weekStart(today);
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = shiftDay(monday, i);
    const state: DayState = isActive(s, key) ? 'done' : isFrozen(s, key) ? 'frozen' : key === today ? 'today' : key > today ? 'future' : 'missed';
    return { key, state };
  });
  return {
    data: s,
    today,
    current,
    doneToday,
    todayCount: s.days[today] ?? 0,
    atRisk: current > 0 && !doneToday,
    lost: lost >= 2 ? lost : 0,
    longest: Math.max(s.longest, current),
    freezes: s.freezes,
    nextMilestone: MILESTONES.find(m => m > current) ?? null,
    week,
    repair: findRepair(s, today),
  };
}

// Chuỗi dài nhất trong dữ liệu (dùng khi dựng lại từ lịch sử cũ)
function longestChain(s: StreakData): number {
  let best = 0;
  for (const d of Object.keys(s.days)) if (isActive(s, d)) best = Math.max(best, streakEndingAt(s, d));
  return best;
}

// Lần đầu: dựng các ngày đã học từ lịch sử luyện tập có sẵn (mỗi câu chỉ còn mốc lần làm gần nhất)
function fromHistory(): StreakData {
  const s = emptyStreak();
  const add = (ts: number, n: number) => {
    if (!ts) return;
    const k = dayKey(new Date(ts));
    s.days[k] = (s.days[k] ?? 0) + n;
  };
  for (const a of Object.values(getHistory())) add(a.ts, 1);
  s.longest = longestChain(s);
  return s;
}

// ---- Lưu trữ ----

const KEY = 'sat_streak_v1';
let dataCache: { raw: string | null; value: StreakData } | null = null;

function parse(raw: string | null): StreakData {
  if (!raw) return fromHistory();
  try {
    const v = JSON.parse(raw);
    return { ...emptyStreak(), ...v, days: v.days || {}, frozen: v.frozen || [], logged: v.logged || [] };
  } catch {
    return emptyStreak();
  }
}

export function getStreakData(): StreakData {
  const raw = readRaw(KEY);
  if (!dataCache || raw !== dataCache.raw) dataCache = { raw, value: parse(raw) };
  return dataCache.value;
}

const today = () => dayKey(new Date());
let viewCache: { data: StreakData; today: string; value: StreakView } | null = null;

export function getStreakView(): StreakView {
  const data = getStreakData();
  const t = today();
  if (!viewCache || viewCache.data !== data || viewCache.today !== t) viewCache = { data, today: t, value: summarize(data, t) };
  return viewCache.value;
}

export const useStreak = () => useStored(getStreakView);

function update(fn: (s: StreakData, today: string) => StreakData): { before: StreakData; after: StreakData } {
  const before = getStreakData();
  const after = fn(before, today());
  if (after !== before || readRaw(KEY) === null) write(KEY, JSON.stringify(after));
  return { before, after };
}

export type ExtendedEvent = Extract<StreakEvent, { kind: 'extended' }>;

// Ghi số câu vừa trả lời. id: chống tính trùng cùng một kết quả (vd. trận 1v1 gửi lại khi tải lại trang).
// Trả về sự kiện nếu lần ghi này vừa nối chuỗi hôm nay.
export function logStudy(n: number, id?: string): ExtendedEvent | null {
  const { before, after } = update((s, t) => applyStudy(s, t, n, id));
  return after.event?.kind === 'extended' && after.event !== before.event ? after.event : null;
}

// Mua thêm một Streak Freeze (đã kiểm tra số dư ở shop)
export function addFreeze(): boolean {
  const { before, after } = update(s => (s.freezes < MAX_FREEZES ? { ...s, freezes: s.freezes + 1 } : s));
  return after !== before;
}

export function repairStreak(): boolean {
  const { before, after } = update(applyRepair);
  return after !== before;
}

// Lưu lần đầu + dùng freeze cho ngày đã lỡ; gọi khi mở trang và khi sang ngày mới
export function settleStreak() {
  update(settle);
}

export function dismissStreakEvent() {
  update((s, t) => {
    const settled = settle(s, t);
    return settled.event ? { ...settled, event: null } : settled;
  });
}

// Sang ngày mới khi trang vẫn mở: vẽ lại huy hiệu và dùng freeze nếu cần
export function useDayRollover() {
  useEffect(() => {
    let last = today();
    const t = setInterval(() => {
      if (today() === last) return;
      last = today();
      settleStreak();
      notifyStored();
    }, 30_000);
    return () => clearInterval(t);
  }, []);
}

// ---- Đang làm bài: hoãn màn chúc mừng cho tới khi xong ----

let focusCount = 0;
const focusListeners = new Set<() => void>();
const emitFocus = () => focusListeners.forEach(l => l());

export function useFocusMode(active: boolean) {
  useEffect(() => {
    if (!active) return;
    focusCount++;
    emitFocus();
    return () => {
      focusCount--;
      emitFocus();
    };
  }, [active]);
}

export function useInFocus(): boolean {
  return useSyncExternalStore(
    l => { focusListeners.add(l); return () => focusListeners.delete(l); },
    () => focusCount > 0,
    () => false,
  );
}
