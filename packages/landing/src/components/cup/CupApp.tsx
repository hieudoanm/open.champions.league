'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PiArrowCounterClockwise,
  PiDiceFive,
  PiDownloadSimple,
  PiFastForward,
  PiPlay,
  PiUploadSimple
} from 'react-icons/pi';
import type { Club, Cup, CupInfo, CupMatch } from '@/lib/types';
import { cupWasm } from '@/lib/wasm';
import CupBracket from './CupBracket';
import CupTeams from './CupTeams';
import { cupParticipantsToClubs } from '@/lib/cup_participants';

const SAVE_KEY = 'ucl-cup-v1';
const DEFAULT_SEED = 42;

/** The leg indexes of tie `t` in a round — final is a single leg. */
function tieLegs(round: { matches: CupMatch[] }, t: number): [number, number | null] {
  if (round.matches.length === 1) return [0, null];
  return [2 * t, 2 * t + 1];
}

function tieCount(round: { matches: CupMatch[] }): number {
  return round.matches.length === 1 ? 1 : round.matches.length / 2;
}

/** Aggregate goals per club index across both legs. */
function aggregate(
  legs: CupMatch[]
): { goals: Map<number, number>; complete: boolean } {
  const goals = new Map<number, number>();
  let complete = true;
  for (const leg of legs) {
    if (leg.home_goals === null || leg.away_goals === null) {
      complete = false;
      continue;
    }
    if (leg.home !== null)
      goals.set(leg.home, (goals.get(leg.home) ?? 0) + leg.home_goals);
    if (leg.away !== null)
      goals.set(leg.away, (goals.get(leg.away) ?? 0) + leg.away_goals);
  }
  return { goals, complete };
}

function tieWinnerIdx(legs: CupMatch[]): number | null {
  const decider = legs[legs.length - 1];
  if (legs.some((l) => l.home_goals === null)) return null;
  if (
    decider.pen_home !== null &&
    decider.pen_away !== null &&
    decider.home !== null &&
    decider.away !== null
  ) {
    return decider.pen_home > decider.pen_away ? decider.home : decider.away;
  }
  const { goals } = aggregate(legs);
  let best: number | null = null;
  let bestGoals = -1;
  let level = false;
  for (const [club, g] of goals) {
    if (g > bestGoals) {
      best = club;
      bestGoals = g;
      level = false;
    } else if (g === bestGoals) {
      level = true;
    }
  }
  return level ? null : best;
}

function LegRow({
  m,
  clubs,
  winner,
  roundIdx,
  matchIdx,
  stateJson,
  act,
  busy
}: {
  m: CupMatch;
  clubs: Club[];
  winner: number | null;
  roundIdx: number;
  matchIdx: number;
  stateJson: string;
  act: (fn: () => Promise<unknown>) => void;
  busy: boolean;
}) {
  const played = m.home_goals !== null;
  const [hg, setHg] = useState('');
  const [ag, setAg] = useState('');

  const clubName = (idx: number | null) =>
    idx === null ? <span className="opacity-50">TBD</span> : clubs[idx].name;

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1">
      <span className="w-8 shrink-0 text-xs opacity-60">
        {m.leg === 0 ? 'Final' : `L${m.leg}`}
      </span>
      <div className="min-w-0 flex-1 text-sm leading-tight">
        <div className="flex items-baseline gap-1">
          <span
            className={`flex-1 truncate ${winner === m.home ? 'font-bold' : ''}`}
          >
            {clubName(m.home)}
          </span>
          <span className="font-mono text-xs">{m.home_goals ?? ''}</span>
        </div>
        <div className="flex items-baseline gap-1">
          <span
            className={`flex-1 truncate ${winner === m.away ? 'font-bold' : ''}`}
          >
            {clubName(m.away)}
          </span>
          <span className="font-mono text-xs">{m.away_goals ?? ''}</span>
        </div>
      </div>
      {played ? (
        <span className="w-14 text-right text-xs">
          {m.decided_by === 'extra_time' && 'aet'}
          {m.decided_by === 'penalties' &&
            `${m.pen_home}–${m.pen_away} p`}
        </span>
      ) : m.home !== null && m.away !== null ? (
        <span className="flex items-center gap-1">
          <input
            type="number"
            min={0}
            className="input input-xs w-9 px-1 text-center font-mono"
            value={hg}
            onChange={(e) => setHg(e.target.value)}
            disabled={busy}
          />
          <span className="text-xs">–</span>
          <input
            type="number"
            min={0}
            className="input input-xs w-9 px-1 text-center font-mono"
            value={ag}
            onChange={(e) => setAg(e.target.value)}
            disabled={busy}
          />
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy || hg === '' || ag === ''}
            onClick={() =>
              act(() =>
                cupWasm.recordResult(
                  stateJson,
                  roundIdx,
                  matchIdx,
                  Number(hg),
                  Number(ag)
                )
              )
            }
          >
            Save
          </button>
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy}
            onClick={() =>
              act(() => cupWasm.simulateMatch(stateJson, roundIdx, matchIdx))
            }
          >
            Sim
          </button>
        </span>
      ) : (
        <span className="w-14" />
      )}
    </div>
  );
}

function TieCard({
  round,
  tie,
  clubs,
  roundIdx,
  stateJson,
  act,
  busy
}: {
  round: { number: number; name: string; matches: CupMatch[] };
  tie: number;
  clubs: Club[];
  roundIdx: number;
  stateJson: string;
  act: (fn: () => Promise<unknown>) => void;
  busy: boolean;
}) {
  const [l1, l2] = tieLegs(round, tie);
  const legs = l2 === null ? [round.matches[l1]] : [round.matches[l1], round.matches[l2]];
  const legIdxs = l2 === null ? [l1] : [l1, l2];
  const winner = tieWinnerIdx(legs);
  const { goals, complete } = aggregate(legs);
  const participants = legs[0].home !== null && legs[0].away !== null;

  return (
    <div className="border-base-300 bg-base-100 rounded-box border p-2">
      {legs.map((m, i) => (
        <LegRow
          key={i}
          m={m}
          clubs={clubs}
          winner={winner}
          roundIdx={roundIdx}
          matchIdx={legIdxs[i]}
          stateJson={stateJson}
          act={act}
          busy={busy}
        />
      ))}
      {participants && complete && winner !== null && (
        <div className="border-base-300 mt-1 border-t pt-1 text-xs">
          <span className="font-semibold">{clubs[winner].name}</span> win{' '}
          {goals.get(winner) ?? 0}–
          {goals.get([...goals.keys()].find((c) => c !== winner) ?? -1) ?? 0}{' '}
          on aggregate
        </div>
      )}
    </div>
  );
}

export default function CupApp() {
  const [stateJson, setStateJson] = useState<string | null>(null);
  const [info, setInfo] = useState<CupInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [tieSel, setTieSel] = useState<{ round: number; tie: number } | null>(null);
  const [view, setView] = useState<'cards' | 'bracket' | 'teams'>('bracket');
  const editorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const cup: Cup | null = useMemo(() => {
    if (!stateJson) return null;
    try {
      return JSON.parse(stateJson) as Cup;
    } catch {
      return null;
    }
  }, [stateJson]);

  const refresh = useCallback(async (json: string) => {
    setStateJson(json);
    setInfo(await cupWasm.info(json));
  }, []);

  const act = useCallback(
    async (fn: () => Promise<unknown>) => {
      setBusy(true);
      setError(null);
      try {
        const out = await fn();
        if (typeof out === 'string') await refresh(out);
        else if (out && typeof out === 'object' && 'clubs' in (out as object))
          await refresh(JSON.stringify(out));
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    },
    [refresh]
  );

  const create = useCallback(
    (s: number) => {
      void act(() => cupWasm.newCup(JSON.stringify(cupParticipantsToClubs()), s));
    },
    [act]
  );

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(SAVE_KEY);
        if (saved) void refresh(saved);
        else create(DEFAULT_SEED);
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(id);
  }, [refresh, create]);

  useEffect(() => {
    if (stateJson) {
      try {
        localStorage.setItem(SAVE_KEY, stateJson);
      } catch {
        /* ignore */
      }
    }
  }, [stateJson]);

  const simulateAll = useCallback(() => {
    if (!stateJson) return;
    void act(async () => {
      let c = JSON.parse(stateJson) as Cup;
      for (let r = 0; r < c.rounds.length; r += 1) {
        c = (await cupWasm.simulateRound(JSON.stringify(c), r)) as Cup;
      }
      return c;
    });
  }, [stateJson, act]);

  const current = info?.current_round ?? null;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8">
      <div className="bg-base-100 py-6">
        <div className="border-base-300 bg-base-100 flex flex-col gap-4 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            {current !== null && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy || !stateJson}
                onClick={() =>
                  act(() => cupWasm.simulateRound(stateJson as string, current))
                }
              >
                <PiPlay className="h-4 w-4" aria-hidden="true" />
                Simulate {cup?.rounds[current]?.name}
              </button>
            )}
            {!info?.complete && cup && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={simulateAll}
                title="Simulate every remaining tie"
              >
                <PiFastForward className="h-4 w-4" aria-hidden="true" />
                Simulate cup
              </button>
            )}
            <span className="bg-base-300 mx-1 h-5 w-px" aria-hidden="true" />
            <button
              type="button"
              className="btn btn-neutral btn-sm"
              disabled={!stateJson}
              onClick={() => {
                if (!stateJson) return;
                const blob = new Blob([stateJson], {
                  type: 'application/json'
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `ucl-cup-seed${info?.seed ?? ''}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              <PiDownloadSimple className="h-4 w-4" aria-hidden="true" />
              Export
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => create(seed)}
              title="Start a new cup with the current seed"
            >
              <PiArrowCounterClockwise className="h-4 w-4" aria-hidden="true" />
              New cup
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => fileRef.current?.click()}
            >
              <PiUploadSimple className="h-3.5 w-3.5" aria-hidden="true" />
              Load saved…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string')
                      void refresh(reader.result);
                  };
                  reader.readAsText(f);
                }
                e.target.value = '';
              }}
            />
            <label className="flex items-center gap-2 text-xs">
              <span className="font-semibold">Seed</span>
              <input
                type="number"
                className="input input-xs w-24 font-mono"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 0)}
              />
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => setSeed(Math.floor(Math.random() * 1_000_000))}
              >
                <PiDiceFive className="h-3.5 w-3.5" aria-hidden="true" />
                Random
              </button>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span>
              {info?.matches_played ?? 0}/{info?.matches_total ?? 253} matches ·
              128 clubs · two-legged ties, neutral final
            </span>
            {info?.complete && info.champion && (
              <span className="font-semibold">Champion: {info.champion}</span>
            )}
            {error && <span className="text-error font-semibold">{error}</span>}
          </div>
          {info && (
            <progress
              className="progress progress-primary w-full"
              value={info.matches_played}
              max={info.matches_total}
            />
          )}
        </div>
      </div>

      {info?.complete && info.champion && (
        <div className="alert border-base-300 bg-base-100 mb-4 shadow">
          <span className="text-lg font-bold">🏆 {info.champion} win the cup</span>
        </div>
      )}

      {cup && (
        <>
          <div className="mb-4 flex gap-1">
            <button
              type="button"
              className={`btn btn-xs ${view === 'bracket' ? 'btn-primary' : ''}`}
              onClick={() => setView('bracket')}
            >
              Bracket
            </button>
            <button
              type="button"
              className={`btn btn-xs ${view === 'cards' ? 'btn-primary' : ''}`}
              onClick={() => setView('cards')}
            >
              Cards
            </button>
            <button
              type="button"
              className={`btn btn-xs ${view === 'teams' ? 'btn-primary' : ''}`}
              onClick={() => setView('teams')}
            >
              Teams
            </button>
          </div>

          {view === 'teams' && <CupTeams cup={cup} />}

          {view === 'bracket' && (
            <CupBracket
              cup={cup}
              selected={tieSel}
              onSelect={(round, tie) => {
                setTieSel({ round, tie });
                  setView('cards');
              }}
            />
          )}

          {view === 'cards' && (
            <div ref={editorRef} className="grid gap-6">
              {cup.rounds.map((r, roundIdx) => (
                <section key={r.number}>
                  <h2 className="mb-2 text-sm font-bold tracking-wide uppercase opacity-70">
                    {r.name}
                  </h2>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {Array.from({ length: tieCount(r) }, (_, t) => (
                      <div
                        key={t}
                        className={
                          tieSel?.round === roundIdx && tieSel?.tie === t
                            ? 'ring-primary/40 rounded-box ring-2'
                            : ''
                        }
                      >
                        <TieCard
                          round={r}
                          tie={t}
                          clubs={cup.clubs}
                          roundIdx={roundIdx}
                          stateJson={stateJson as string}
                          act={act}
                          busy={busy}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
