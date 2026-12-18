import type { Metadata } from 'next';
import Link from 'next/link';
import type { FC } from 'react';
import {
  PiArrowRight,
  PiCheckCircle,
  PiGitBranch,
  PiGlobe,
  PiPlay,
  PiShieldCheck,
  PiTrophy
} from 'react-icons/pi';
import CTA from '@/components/landing/CTA';
import Features from '@/components/landing/Features';
import Hero from '@/components/landing/Hero';
import SectionHead from '@/components/landing/SectionHead';
import Terminal from '@/components/landing/Terminal';

export const metadata: Metadata = {
  title: 'Simulator',
  description:
    'Simulate the Champions League six ways — single and double elimination cups, single and double round-robin leagues, and Swiss-system formats with and without a knockout — all in your browser.',
  alternates: { canonical: '/' }
};

const REPO = 'https://github.com/hieudoanm/open.champions.league';
const SIM = '/simulation';

const FORMATS = [
  {
    href: '/simulation/cup/single',
    group: 'Single',
    name: 'Cup · single elimination',
    tagline: '128 clubs · two-legged ties · 253 matches',
    description:
      'A tennis-style seeded knockout: two-legged ties, a neutral final — the champion plays 13 matches.'
  },
  {
    href: '/simulation/league/single',
    group: 'Single',
    name: 'League · single round robin',
    tagline: '16 clubs · 15 rounds · 120 matches',
    description:
      'Everyone plays everyone once, classic 3–1–0 scoring, goal-difference tiebreaks.'
  },
  {
    href: '/simulation/swiss/knockout',
    group: 'Single',
    name: 'Swiss + knockout',
    tagline: '32 clubs · 10 rounds + top-8 cup',
    description:
      'Ten rounds of Swiss pairings, then the top eight advance to two-legged quarter-finals, semi-finals and a final.'
  },
  {
    href: '/simulation/cup/double',
    group: 'Double',
    name: 'Cup · double elimination',
    tagline: '128 clubs · two brackets · ~254 matches',
    description:
      'Lose twice and you are out: winners and losers brackets, a grand final with a possible bracket reset.'
  },
  {
    href: '/simulation/league/double',
    group: 'Double',
    name: 'League · double round robin',
    tagline: '16 clubs · 30 rounds · 240 matches',
    description:
      'Everyone plays everyone home and away — the traditional domestic-league format.'
  },
  {
    href: '/simulation/swiss/full',
    group: 'Double',
    name: 'Swiss · full',
    tagline: '32 clubs · 15 rounds · 240 matches',
    description:
      'The pure Swiss system: score-group pairings with no rematches, Buchholz tiebreakers, 1–0.5–0 scoring.'
  }
];

const StatusPanel: FC = () => (
  <div className="card border-base-300 bg-base-100 border p-6 shadow-sm">
    <div className="flex items-start justify-between gap-5">
      <div>
        <p className="text-base-content/50 m-0 text-xs font-semibold tracking-wide uppercase">
          Engine status
        </p>
        <h2 className="text-base-content m-0 mt-2 text-2xl font-bold">
          Six formats, one engine hub
        </h2>
      </div>
      <div className="bg-base-200 text-base-content flex h-11 w-11 shrink-0 items-center justify-center rounded-xl">
        <PiTrophy className="h-6 w-6" aria-hidden="true" />
      </div>
    </div>
    <p className="text-base-content/60 mt-4 mb-0 text-sm leading-6">
      Every format runs in your browser: a Rust Swiss pairing engine compiled to
      WebAssembly plus deterministic TypeScript engines for the league and cup
      brackets — fixtures generated round by round, no backend, no accounts.
    </p>
    <div className="border-base-300 mt-5 grid gap-3 border-t pt-5 sm:grid-cols-2">
      <div>
        <p className="text-base-content/50 m-0 text-xs">Formats</p>
        <p className="text-base-content m-0 mt-1 font-bold tabular-nums">
          6 playable
        </p>
      </div>
      <div>
        <p className="text-base-content/50 m-0 text-xs">Participants</p>
        <p className="text-base-content m-0 mt-1 font-bold">
          Opta power rankings
        </p>
      </div>
    </div>
  </div>
);

const SwissSection: FC = () => (
  <section id="swiss" className="bg-base-200 py-20">
    <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 lg:grid-cols-[1fr_1fr]">
      <div>
        <SectionHead
          title="A real Swiss system, not random fixtures"
          description="After every round the engine re-pairs all 32 clubs from the standings — identical scores first, controlled floats for odd groups, and a constrained matching that forbids rematches. Play it as a pure 15-round table, or let the top eight battle through a knockout."
        />
        <ul className="m-0 mt-6 flex list-none flex-col gap-3 p-0">
          {[
            'Round 1 pairs UEFA coefficient seeds 1–16 vs 17–32',
            'Score groups pair identical points; odd groups float one club',
            'Min-cost perfect matching — blossom algorithm + local search',
            'No repeated opponents, no byes, exactly 16 matches per round',
            'Home and away desires alternate like chess colours where possible',
            'Buchholz and modified Buchholz break ties — points never inflate'
          ].map((item) => (
            <li key={item} className="flex items-start gap-3">
              <PiCheckCircle
                className="text-primary mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <span className="text-base-content/70 text-sm">{item}</span>
            </li>
          ))}
        </ul>
      </div>
      <Terminal
        lines={[
          '$ pnpm install',
          '$ pnpm --filter @open.champions.league/landing dev',
          '→ http://localhost:3000/simulation',
          '',
          '# or drive the engine from the CLI',
          '$ cargo run -p champions-cli -- new --seed 7 --random',
          '$ cargo run -p champions-cli -- fixtures && cargo run -p champions-cli -- simulate'
        ]}
      />
    </div>
  </section>
);

const FormatsSection: FC = () => (
  <section id="formats" className="py-20">
    <div className="mx-auto w-full max-w-6xl px-5">
      <SectionHead
        title="Six tournament formats"
        description="Pick a format, set a seed, and play — or let the engine simulate. Same seed, same tournament, every time."
      />
      {(['Single', 'Double'] as const).map((group) => (
        <div key={group} className="mb-8 last:mb-0">
          <h3 className="text-base-content/60 m-0 mb-4 text-xs font-bold tracking-wide uppercase">
            {group}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FORMATS.filter((f) => f.group === group).map((f) => (
              <Link
                key={f.href}
                href={f.href}
                className="card border-base-300 bg-base-100 hover:border-primary group border p-5 shadow-sm transition-colors"
              >
                <h4 className="text-base-content m-0 flex items-center justify-between text-base font-bold">
                  {f.name}
                  <PiArrowRight
                    className="text-primary h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </h4>
                <p className="text-base-content/50 mt-1 mb-0 text-xs font-semibold">
                  {f.tagline}
                </p>
                <p className="text-base-content/60 mt-2 mb-0 text-sm leading-6">
                  {f.description}
                </p>
              </Link>
            ))}
          </div>
        </div>
      ))}
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link href={SIM} className="btn btn-primary">
          <PiPlay className="h-4 w-4" aria-hidden="true" />
          Open the simulator
        </Link>
        <span className="text-base-content/50 text-xs">
          Runs entirely in your browser via WebAssembly — state persists in
          localStorage, export JSON anytime.
        </span>
      </div>
    </div>
  </section>
);

const Home: FC = () => (
  <main>
    <Hero
      title="The Champions League, six ways."
      description="Single and double elimination cups, single and double round-robins, and Swiss-system formats — from 16-club leagues to a 128-club cup and a 32-club Swiss engine with chess-style pairing."
      primary={{ label: 'Open the simulator', href: SIM }}
      secondary={{ label: 'How Swiss works', href: '#swiss' }}
      stats={[
        { value: '6', label: 'formats' },
        { value: '32', label: 'clubs max' },
        { value: '128', label: 'cup field' }
      ]}
    >
      <StatusPanel />
    </Hero>
    <FormatsSection />
    <SwissSection />
    <Features
      title="Real tournament engines, not random fixtures"
      description="The pairing and bracket engines enforce the competition rules end to end — score groups, floats, no rematches, home-away balance, seeded ties — then prove every result is reproducible."
      features={[
        {
          title: 'Deterministic pairing',
          body: 'Swiss fixtures come from a constrained min-cost matching over score groups; cup and league brackets seed from the Opta power rankings. Same seed and results always produce the same tournament.',
          icon: PiGitBranch
        },
        {
          title: 'Honest tiebreakers',
          body: 'Buchholz and modified Buchholz decide close Swiss finishes; knockout ties go to extra time and penalties. Goals and wins are statistics only where the format says so.',
          icon: PiShieldCheck
        },
        {
          title: 'Runs anywhere',
          body: 'Rust engine compiled to WebAssembly plus framework-free TypeScript engines. No API keys, no backend, no accounts — state persists in localStorage.',
          icon: PiGlobe
        }
      ]}
    />
    <CTA
      title="Play a Champions League in your browser"
      description="Open the simulator, pick a format and a seed, then play round by round — or simulate the whole tournament at once."
      primary={{
        label: 'Open the simulator',
        href: SIM
      }}
      secondary={{ label: 'View on GitHub', href: REPO }}
    />
  </main>
);

export default Home;
