import { MAX_FREEZES, addFreeze, getStreakView, repairStreak } from './streak';
import { DEFAULT_THEME, earn, equipTheme, getWallet, setOwnedTheme, spend } from './wallet';

// Cửa hàng: Streak Freeze, sửa chuỗi vừa mất, giao diện.
// Giao diện chỉ đổi các trang ngoài phòng thi; cửa sổ làm bài Bluebook luôn giữ màu gốc.

export interface Theme {
  id: string;
  name: string;
  description: string;
  price: number;
  dark?: boolean;
}

export const THEMES: Theme[] = [
  { id: DEFAULT_THEME, name: 'Bluebook', description: 'The classic test-day look.', price: 0 },
  { id: 'graph', name: 'Graph Paper', description: 'A quiet grid, like the back of your scratch paper.', price: 150 },
  { id: 'lagoon', name: 'Lagoon', description: 'Cool teal water and soft light.', price: 200 },
  { id: 'matcha', name: 'Matcha', description: 'Calm greens for long study sessions.', price: 200 },
  { id: 'sakura', name: 'Sakura', description: 'Pink petals drifting behind your work.', price: 250 },
  { id: 'golden', name: 'Golden Hour', description: 'A warm sunset glow.', price: 250 },
  { id: 'midnight', name: 'Midnight', description: 'A starry night sky for late practice.', price: 400, dark: true },
];

export const FREEZE_PRICE = 60;
export const REPAIR_PRICE = 150;

export type BuyResult = { ok: true } | { ok: false; error: string };
const fail = (error: string): BuyResult => ({ ok: false, error });
const broke = (price: number) => fail(`You need ${price - getWallet().balance} more gems.`);

export function buyFreeze(): BuyResult {
  if (getStreakView().freezes >= MAX_FREEZES) return fail(`You already hold ${MAX_FREEZES} Streak Freezes.`);
  if (!spend(FREEZE_PRICE, 'Streak Freeze')) return broke(FREEZE_PRICE);
  if (!addFreeze()) {
    earn([{ amount: FREEZE_PRICE, label: 'Refund' }]);
    return fail('Could not add the Streak Freeze.');
  }
  return { ok: true };
}

export function buyRepair(): BuyResult {
  const repair = getStreakView().repair;
  if (!repair) return fail('There is no recent streak to repair.');
  if (!spend(REPAIR_PRICE, 'Streak Repair')) return broke(REPAIR_PRICE);
  if (!repairStreak()) {
    earn([{ amount: REPAIR_PRICE, label: 'Refund' }]);
    return fail('Could not repair the streak.');
  }
  return { ok: true };
}

export function buyTheme(id: string): BuyResult {
  const theme = THEMES.find(t => t.id === id);
  if (!theme) return fail('Unknown theme.');
  if (getWallet().owned.includes(id)) {
    equipTheme(id);
    return { ok: true };
  }
  if (!spend(theme.price, `Theme: ${theme.name}`)) return broke(theme.price);
  setOwnedTheme(id, true);
  return { ok: true };
}
