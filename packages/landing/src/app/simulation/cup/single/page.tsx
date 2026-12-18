import type { Metadata } from 'next';
import type { FC } from 'react';
import CupApp from '@/components/cup/CupApp';

export const metadata: Metadata = {
  title: 'Single-Elimination Cup Simulator',
  description:
    'Play the 128-club single-elimination cup simulator — tennis-style seeded bracket, two-legged ties, extra time and penalties, generated entirely in your browser.',
  alternates: { canonical: '/simulation/cup/single' }
};

const CupSinglePage: FC = () => <CupApp />;

export default CupSinglePage;
