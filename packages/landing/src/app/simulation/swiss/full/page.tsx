import type { Metadata } from 'next';
import type { FC } from 'react';
import TournamentApp from '@/components/simulation/TournamentApp';

export const metadata: Metadata = {
  title: 'Swiss Simulator — Full',
  description:
    'Play the UEFA Champions League Swiss-system simulator — 32 clubs, 15 rounds, 240 matches, generated entirely in your browser.',
  alternates: { canonical: '/simulation/swiss/full' }
};

const FullPage: FC = () => <TournamentApp />;

export default FullPage;
