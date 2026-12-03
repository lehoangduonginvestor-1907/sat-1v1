'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useInFocus } from '@/lib/streak';
import { clearPending, saveWallet, usePreviewTheme, useWallet } from '@/lib/wallet';
import { GEM, GemIcon } from './GemBadge';

// Gắn một lần ở layout: lưu ví lần đầu, áp giao diện đang dùng, báo "+N gems" khi không đang làm bài
export default function RewardsHost() {
  const wallet = useWallet();
  const preview = usePreviewTheme();
  const inFocus = useInFocus();

  useEffect(() => { saveWallet(); }, []);

  const theme = preview ?? wallet?.theme;
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
  }, [theme]);

  const pending = wallet?.pending;
  const show = Boolean(pending && !inFocus);
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(clearPending, 5000);
    return () => clearTimeout(t);
  }, [show, pending?.amount]);

  if (!show || !pending) return null;
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] gem-toast" role="status" aria-live="polite">
      <Link href="/shop" onClick={clearPending}
        className="flex items-center gap-3 bg-white rounded-full shadow-[0_6px_24px_rgb(0_0_0/0.18)] border border-[#ede9fe] pl-3 pr-5 py-2.5 text-[var(--bb-ink)]">
        <GemIcon size={26} />
        <span className="font-black text-lg tabular-nums" style={{ color: GEM }}>+{pending.amount}</span>
        <span className="text-sm text-[#505050] max-w-[60vw] truncate">gems · {pending.labels.join(' · ')}</span>
      </Link>
    </div>
  );
}
