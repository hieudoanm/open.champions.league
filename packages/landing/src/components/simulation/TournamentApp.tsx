'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  Standing,
  Tournament,
  TournamentInfo,
  TournamentStats
} from '@/lib/types';
import { wasm } from '@/lib/wasm';
import { participantsToClubs } from '@/lib/participants';
import Controls from './Controls';
import type { Tab } from './types-shared';
import OverviewTab from './OverviewTab';
import TeamsTab from './TeamsTab';
import FixturesTab from './FixturesTab';
import PairingsTab from './PairingsTab';
import StandingsTab from './StandingsTab';
import StatsTab from './StatsTab';
import HistoryTab from './HistoryTab';

const SAVE_KEY = 'ucl-tournament-v1';
const DEFAULT_SEED = 42;

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'standings', label: 'Standings' },
  { id: 'fixtures', label: 'Fixtures' },
  { id: 'pairings', label: 'Pairings' },
  { id: 'history', label: 'History' },
  { id: 'stats', label: 'Statistics' },
  { id: 'teams', label: 'Teams' }
];

export default function TournamentApp() {
  const [stateJson, setStateJson] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [roundSel, setRoundSel] = useState<number>(-1); // -1 = current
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

  // Restore a saved tournament on mount; otherwise auto-create the default
  // Opta-32 tournament (like the FIFA app's createInitialTournament).
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(SAVE_KEY);
        if (saved) {
          void refresh(saved);
        } else {
          void act(() =>
            wasm.newTournament(
              JSON.stringify(participantsToClubs()),
              DEFAULT_SEED,
              false,
              15
            )
          );
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(id);
  }, [refresh, act]);

  // Persist.
  useEffect(() => {
    if (stateJson) {
      try {
        localStorage.setItem(SAVE_KEY, stateJson);
      } catch {
        /* ignore */
      }
    }
  }, [stateJson]);

  const importSave = useCallback(
    (file: File) => {
      void file.text().then((text) => {
        try {
          void refresh(text);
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
      void act(() =>
        wasm.newTournament(JSON.stringify(participantsToClubs()), seed, false, 15)
      );
      setRoundSel(-1);
      setTab('overview');
    },
    [act]
  );

  // Fast-forward the whole tournament: generate + simulate every remaining
  // round until all 15 are complete.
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
    const blob = new Blob([stateJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ucl-tournament-seed${info?.seed ?? ''}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [stateJson, info]);

  const playedTotal = tournament
    ? tournament.rounds.reduce(
        (n, r) => n + r.matches.filter((m) => m.home_goals !== null).length,
        0
      )
    : 0;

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
              Champions League Swiss-System Simulator
            </h1>
            <p className="text-base-content mt-3 mb-0 text-base leading-7">
              32 clubs play 15 rounds of pure Swiss pairings — no groups, no
              knockouts. Fixtures are generated round by round from the current
              standings, with Buchholz tiebreakers deciding the champion.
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
              <p className="m-0 text-2xl font-bold tabular-nums">240</p>
              <p className="text-base-content m-0 text-xs">matches</p>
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
          </div>
        </>
      )}
    </main>
  );
}
