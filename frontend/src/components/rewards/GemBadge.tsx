'use client';

import React from 'react';
import Link from 'next/link';
import { Gem } from 'lucide-react';
import { useWallet } from '@/lib/wallet';
import StreakBadge from '@/components/streak/StreakBadge';

export const GEM = '#7c3aed';

export function GemIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return <Gem size={size} strokeWidth={1.8} className={className} style={{ color: GEM, fill: '#ddd6fe' }} aria-hidden />;
}

// Số gem trên header; bấm để vào cửa hàng
export function GemBadge({ className = '' }: { className?: string }) {
  const wallet = useWallet();
  if (!wallet) return <span className={`w-12 ${className}`} />;
  return (
    <Link href="/shop" title="Gems: open the Shop" aria-label={`${wallet.balance} gems. Open the Shop.`}
      className={`flex items-center gap-1 rounded-full pl-1.5 pr-2.5 py-1 font-bold text-[16px] tabular-nums hover:bg-[#f2f2f2] ${className}`}>
      <GemIcon size={20} />
      <span style={{ color: GEM }}>{wallet.balance}</span>
    </Link>
  );
}

// Streak + gem, dùng chung cho header các trang
export default function HeaderStats({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center ${className}`}>
      <StreakBadge />
      <GemBadge />
    </div>
  );
}
