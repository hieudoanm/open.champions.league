import type { Metadata } from 'next';
import type { FC } from 'react';
import DoubleElimApp from '@/components/cup/DoubleElimApp';

export const metadata: Metadata = {
  title: 'Double-Elimination Cup Simulator',
  description:
    'Play the 128-club double-elimination cup simulator — winners and losers brackets, a grand final with bracket reset, generated entirely in your browser.',
  alternates: { canonical: '/simulation/cup/double' }
};

const CupDoublePage: FC = () => <DoubleElimApp />;

export default CupDoublePage;
