import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shop · SAT Arena',
  description: 'Spend the gems you earn by practicing on Streak Freezes, Streak Repairs and themes.',
};

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
