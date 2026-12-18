import type { Metadata } from 'next';
import Link from 'next/link';
import type { FC } from 'react';

export const metadata: Metadata = {
  title: 'Simulator',
  description:
    'Six ways to simulate the Champions League: knockout cups in single and double elimination, round-robin leagues, and two Swiss-system formats — all in your browser.',
  alternates: { canonical: '/simulation' }
};

interface Format {
  href: string;
  name: string;
  tagline: string;
  description: string;
}

const GROUPS: { title: string; blurb: string; formats: Format[] }[] = [
  {
    title: 'Single',
    blurb: 'One chance — a single elimination bracket or a single round robin.',
    formats: [
      {
        href: '/simulation/cup/single',
        name: 'Cup · single elimination',
        tagline: '128 clubs · two-legged ties · 253 matches',
        description:
          'A tennis-style seeded knockout: two-legged ties, a neutral final — the champion plays 13 matches.'
      },
      {
        href: '/simulation/league/single',
        name: 'League · single round robin',
        tagline: '16 clubs · 15 rounds · 120 matches',
        description:
          'Everyone plays everyone once, classic 3–1–0 scoring, goal-difference tiebreaks.'
      },
      {
        href: '/simulation/swiss/knockout',
        name: 'Swiss + knockout',
        tagline: '32 clubs · 10 rounds + top-8 cup',
        description:
          'Ten rounds of Swiss pairings, then the top eight advance to two-legged quarter-finals, semi-finals and a final — seeded home and away.'
      }
    ]
  },
  {
    title: 'Double',
    blurb:
      'Second chances — double elimination, home-and-away rematches, or the full marathon table.',
    formats: [
      {
        href: '/simulation/cup/double',
        name: 'Cup · double elimination',
        tagline: '128 clubs · two brackets · ~254 matches',
        description:
          'Lose twice and you are out: winners and losers brackets, a grand final with a possible bracket reset.'
      },
      {
        href: '/simulation/league/double',
        name: 'League · double round robin',
        tagline: '16 clubs · 30 rounds · 240 matches',
        description:
          'Everyone plays everyone home and away — the traditional domestic-league format.'
      },
      {
        href: '/simulation/swiss/full',
        name: 'Swiss · full',
        tagline: '32 clubs · 15 rounds · 240 matches',
        description:
          'The pure Swiss system: score-group pairings with no rematches, Buchholz tiebreakers, 1–0.5–0 scoring.'
      }
    ]
  }
];

const SimulationHub: FC = () => (
  <main className="mx-auto w-full max-w-6xl px-5 py-10">
    <h1 className="mb-2 text-3xl font-bold">Simulations</h1>
    <p className="mb-8 text-sm opacity-70">
      Six tournament formats over the Opta power rankings — every match
      simulated deterministically in your browser.
    </p>
    {GROUPS.map((group) => (
      <section key={group.title} className="mb-10 last:mb-0">
        <div className="mb-4">
          <h2 className="text-xl font-bold">{group.title}</h2>
          <p className="text-sm opacity-70">{group.blurb}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {group.formats.map((f) => (
            <Link
              key={f.href}
              href={f.href}
              className="card bg-base-100 border-base-300 hover:border-primary border shadow transition-colors"
            >
              <div className="card-body">
                <h3 className="card-title">{f.name}</h3>
                <p className="text-xs font-semibold opacity-60">{f.tagline}</p>
                <p className="text-sm">{f.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    ))}
  </main>
);

export default SimulationHub;
