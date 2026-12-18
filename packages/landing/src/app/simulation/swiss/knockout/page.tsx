import type { Metadata } from 'next';
import type { FC } from 'react';
import SwissKnockoutApp from '@/components/simulation/SwissKnockoutApp';

export const metadata: Metadata = {
  title: 'Swiss + Knockout Simulator',
  description:
    '10 rounds of Swiss pairings, then the top 8 clubs advance to a two-legged knockout bracket — quarter-finals, semi-finals and final.',
  alternates: { canonical: '/simulation/swiss/knockout' }
};

const KnockoutPage: FC = () => <SwissKnockoutApp />;

export default KnockoutPage;
