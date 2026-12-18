import type { Metadata } from 'next';
import type { FC } from 'react';
import LeagueApp from '@/components/league/LeagueApp';

export const metadata: Metadata = {
  title: 'Single Round-Robin League Simulator',
  description:
    'Play the 16-club single round-robin league simulator — everyone plays everyone once, 3-1-0 scoring, generated entirely in your browser.',
  alternates: { canonical: '/simulation/league/single' }
};

const LeagueSinglePage: FC = () => <LeagueApp />;

export default LeagueSinglePage;
