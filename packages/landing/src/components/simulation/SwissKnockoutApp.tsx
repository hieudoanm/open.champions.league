'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { PiArrowRight, PiGitBranch } from 'react-icons/pi';
import type {
  Standing,
  Tournament,
  TournamentInfo,
  TournamentStats
} from '@/lib/types';
import { wasm } from '@/lib/wasm';
import { participantsToClubs } from '@/lib/participants';
import {
  buildKnockout,
  knockoutInfo,
  recordKoLeg,
  simulateKoLeg,
  simulateKoRound,
  type Knockout,
  type KoRoundName,
  type QualifiedClub
} from '@/lib/format/swissknockout';
import Controls from './Controls';
import type { Tab } from './types-shared';
import OverviewTab from './OverviewTab';
import TeamsTab from './TeamsTab';
import FixturesTab from './FixturesTab';
import PairingsTab from './PairingsTab';
import StandingsTab from './StandingsTab';
import StatsTab from './StatsTab';
import HistoryTab from './HistoryTab';
import KnockoutTab from './KnockoutTab';

const SAVE_KEY = 'ucl-swiss-knockout-v1';
const DEFAULT_SEED = 42;
const SWISS_ROUNDS = 10;

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'standings', label: 'Standings' },
  { id: 'fixtures', label: 'Fixtures' },
  { id: 'pairings', label: 'Pairings' },
  { id: 'history', label: 'History' },
  { id: 'stats', label: 'Statistics' },
  { id: 'teams', label: 'Teams' },
  { id: 'knockout', label: 'Knockout' }
];

interface Save {
  tournament: string;
  knockout: Knockout | null;
}

export default function SwissKnockoutApp() {
  const [stateJson, setStateJson] = useState<string | null>(null);
  const [knockout, setKnockout] = useState<Knockout | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [roundSel, setRoundSel] = useState<number>(-1);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [stats, setStats] = useState<TournamentStats | null>(null);
  const [info, setInfo] = useState<TournamentInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tournament: Tournament | null = useMemo(() => {
    if (!stateJson) return null;
    try {
      return JSON.parse(stateJson) as Tournament;
    } catch {
      return null;
    }
  }, [stateJson]);

  const refresh = useCallback(async (json: string) => {
    setStateJson(json);
    const [st, ss, inf] = await Promise.all([
      wasm.standings(json),
      wasm.stats(json),
      wasm.info(json)
    ]);
    setStandings(st);
    setStats(ss);
    setInfo(inf);
  }, []);

  const act = useCallback(
    async (fn: () => Promise<unknown>) => {
      setBusy(true);
      setError(null);
      try {
        const out = await fn();
        const json = typeof out === 'string' ? out : JSON.stringify(out);
        await refresh(json);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [refresh]
  );

  // Restore a saved tournament+bracket on mount; otherwise auto-create the
  // default 10-round Opta-32 Swiss phase.
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(SAVE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Save;
          if (parsed.tournament) {
            void refresh(parsed.tournament);
            setKnockout(parsed.knockout ?? null);
            return;
          }
        }
        void act(() =>
          wasm.newTournament(
            JSON.stringify(participantsToClubs()),
            DEFAULT_SEED,
            false,
            SWISS_ROUNDS
          )
        );
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(id);
  }, [refresh, act]);

  // Persist tournament + bracket together.
  useEffect(() => {
    if (!stateJson) return;
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({ tournament: stateJson, knockout } satisfies Save)
      );
    } catch {
      /* ignore */
    }
  }, [stateJson, knockout]);

  const importSave = useCallback(
    (file: File) => {
      void file.text().then((text) => {
        try {
          const parsed = JSON.parse(text) as Partial<Save> & { seed?: number };
          if (parsed.tournament) {
            void refresh(parsed.tournament);
            setKnockout(parsed.knockout ?? null);
          } else {
            void refresh(text);
            setKnockout(null);
          }
          setRoundSel(-1);
        } catch (e) {
          setError(e instanceof Error ? e.message : String(e));
        }
      });
    },
    [refresh]
  );

  const applyConfig = useCallback(
    (seed: number) => {
      setKnockout(null);
      void act(() =>
        wasm.newTournament(
          JSON.stringify(participantsToClubs()),
          seed,
          false,
          SWISS_ROUNDS
        )
      );
      setRoundSel(-1);
      setTab('overview');
    },
    [act]
  );

  // Fast-forward the Swiss phase: generate + simulate all 10 rounds.
  const simulateAll = useCallback(() => {
    if (!stateJson) return;
    void act(async () => {
      let t = JSON.parse(stateJson) as Tournament;
      for (;;) {
        const last = t.rounds[t.rounds.length - 1];
        const lastDone =
          last !== undefined &&
          last.matches.every((m) => m.home_goals !== null);
        if (lastDone || last === undefined) {
          if (t.rounds.length >= t.rounds_total) break;
          t = await wasm.generateRound(JSON.stringify(t));
          continue;
        }
        t = await wasm.simulateRound(JSON.stringify(t));
      }
      return t;
    });
  }, [stateJson, act]);

  const exportSave = useCallback(() => {
    if (!stateJson) return;
    const blob = new Blob([JSON.stringify({ tournament: stateJson, knockout })], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ucl-swiss-knockout-seed${info?.seed ?? ''}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [stateJson, knockout, info]);

  const swissDone = useMemo(() => {
    if (!tournament) return false;
    return (
      tournament.rounds.length >= tournament.rounds_total &&
      tournament.rounds.every((r) => r.matches.every((m) => m.home_goals !== null))
    );
  }, [tournament]);

  const advanceToKnockout = useCallback(() => {
    if (!tournament || standings.length < 8) return;
    const top8 = [...standings]
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 8)
      .map((s): QualifiedClub => {
        const club = tournament.clubs[s.club];
        return {
          id: club.id,
          name: club.name,
          country: club.country,
          rating: (club.attack + club.defence) / 2,
          rank: s.rank
        };
      });
    setKnockout(buildKnockout(tournament.seed, top8));
    setTab('knockout');
  }, [tournament, standings]);

  const playedTotal = useMemo(() => {
    const swiss = tournament
      ? tournament.rounds.reduce(
          (n, r) => n + r.matches.filter((m) => m.home_goals !== null).length,
          0
        )
      : 0;
    const koLegs = knockout ? knockoutInfo(knockout).legsPlayed : 0;
    return swiss + koLegs;
  }, [tournament, knockout]);

  return (
    <main className="bg-base-200/45 min-h-screen">
      {/* Header */}
      <section className="border-base-300 bg-base-100 border-b">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-end justify-between gap-5 px-4 py-8">
          <div className="max-w-3xl">
            <p className="text-base-content m-0 text-xs font-semibold tracking-wide uppercase">
              Interactive tournament simulation
            </p>
            <h1 className="m-0 mt-2 text-4xl font-bold tracking-tight text-balance">
              Swiss + Knockout Simulator
            </h1>
            <p className="text-base-content mt-3 mb-0 text-base leading-7">
              32 clubs play 10 rounds of Swiss pairings, then the top eight
              advance to a two-legged quarter-final, semi-final and final —
              seeded home and away from the standings.
            </p>
            <p className="text-base-content mt-2 mb-0 text-xs">
              Deterministic seed{' '}
              <span className="font-semibold">
                {info?.seed ?? tournament?.seed ?? DEFAULT_SEED}
              </span>
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="border-base-300 rounded-xl border px-4 py-3">
              <p className="m-0 text-2xl font-bold tabular-nums">32</p>
              <p className="text-base-content m-0 text-xs">clubs</p>
            </div>
            <div className="border-base-300 rounded-xl border px-4 py-3">
              <p className="m-0 text-2xl font-bold tabular-nums">10+3</p>
              <p className="text-base-content m-0 text-xs">rounds</p>
            </div>
            <div className="border-base-300 rounded-xl border px-4 py-3">
              <p className="m-0 text-2xl font-bold tabular-nums">
                {playedTotal}
              </p>
              <p className="text-base-content m-0 text-xs">matches played</p>
            </div>
          </div>
        </div>
      </section>

      <Controls
        tournament={tournament}
        info={info}
        busy={busy}
        error={error}
        onGenerate={() => void act(() => wasm.generateRound(stateJson!))}
        onSimulateRound={() => void act(() => wasm.simulateRound(stateJson!))}
        onSimulateAll={simulateAll}
        onExport={exportSave}
        onNewTournament={applyConfig}
        onImportFile={importSave}
        metaLabel="32 Opta participants · 10 rounds · 174 matches"
        suppressChampion
      />

      {tournament && (
        <>
          {/* Tabs */}
          <div className="border-base-300 bg-base-100 border-b">
            <div className="mx-auto flex max-w-[1800px] gap-1 overflow-x-auto px-4">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`border-b-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors ${
                    tab === t.id
                      ? 'border-neutral text-base-content'
                      : 'text-base-content hover:text-base-content border-transparent'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mx-auto max-w-[1800px] px-4 py-6">
            {tab === 'overview' && (
              <OverviewTab
                tournament={tournament}
                standings={standings}
                info={info}
                onNavigate={setTab}
              />
            )}
            {tab === 'standings' && <StandingsTab standings={standings} />}
            {tab === 'teams' && (
              <TeamsTab tournament={tournament} standings={standings} />
            )}
            {tab === 'fixtures' && (
              <FixturesTab
                tournament={tournament}
                stateJson={stateJson!}
                selected={roundSel}
                onSelectRound={setRoundSel}
                act={act}
                busy={busy}
              />
            )}
            {tab === 'pairings' && (
              <PairingsTab
                tournament={tournament}
                selected={roundSel}
                onSelectRound={setRoundSel}
              />
            )}
            {tab === 'stats' && stats && <StatsTab stats={stats} />}
            {tab === 'history' && <HistoryTab tournament={tournament} />}
            {tab === 'knockout' &&
              (knockout ? (
                <KnockoutTab
                    ko={knockout}
                    busy={busy}
                    onSimLeg={(tieId, legIdx) =>
                      setKnockout((k) =>
                        k ? simulateKoLeg(k, tieId, legIdx) : k
                      )
                    }
                    onSimRound={(round: KoRoundName) =>
                      setKnockout((k) => (k ? simulateKoRound(k, round) : k))
                    }
                    onRecordLeg={(tieId, legIdx, h, a) =>
                      setKnockout((k) =>
                        k ? recordKoLeg(k, tieId, legIdx, h, a) : k
                      )
                    }
                  />
              ) : (
                <div className="card bg-base-100 border-base-300 shadow">
                  <div className="card-body items-center gap-3 py-10 text-center">
                    <PiGitBranch className="h-8 w-8" aria-hidden="true" />
                    <p className="text-sm">
                      {swissDone
                        ? 'Swiss phase complete — advance the top 8 to the knockout bracket.'
                        : `Complete all ${SWISS_ROUNDS} Swiss rounds to unlock the knockout bracket.`}
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!swissDone || busy}
                      onClick={advanceToKnockout}
                    >
                      Advance top 8 to knockout
                      <PiArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </>
      )}
    </main>
  );
}
