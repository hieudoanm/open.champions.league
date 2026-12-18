'use client';

// Double-elimination cup UI — winners + losers brackets, grand final with
// bracket reset. Simulation-only (no manual entry): every match is a single
// neutral-venue game decided by extra time / penalties.

import { useCallback, useEffect, useState } from 'react';
import {
  PiArrowCounterClockwise,
  PiDiceFive,
  PiFastForward,
  PiPlay
} from 'react-icons/pi';
import type { DeMatch, DoubleElim } from '@/lib/format/doubleElim';
import {
  createDoubleElim,
  doubleElimInfo,
  matchWinner,
  roundOrder,
  simulateAll,
  simulateNextRound,
  teamStatus
} from '@/lib/format/doubleElim';

const SAVE_KEY = 'ucl-cup-double-v1';
const DEFAULT_SEED = 42;

function clubName(de: DoubleElim, club: number | null): string {
  if (club === null) return 'TBD';
  return de.clubs[club].name;
}

function MatchCard({ de, m }: { de: DoubleElim; m: DeMatch }) {
  const winner = matchWinner(m);
  const played = m.homeGoals !== null;
  const pens = m.penHome !== null && m.penAway !== null;
  return (
    <div className="border-base-300 bg-base-100 w-56 rounded-lg border p-2 text-sm shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`truncate ${played && winner === m.home ? 'font-bold' : ''} ${m.home === null ? 'opacity-40' : ''}`}
        >
          {clubName(de, m.home)}
        </span>
        <span className="font-mono text-xs font-semibold">
          {played ? m.homeGoals : ''}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`truncate ${played && winner === m.away ? 'font-bold' : ''} ${m.away === null ? 'opacity-40' : ''}`}
        >
          {clubName(de, m.away)}
        </span>
        <span className="font-mono text-xs font-semibold">
          {played ? m.awayGoals : ''}
          {pens && (
            <span className="opacity-60">
              {' '}
              ({m.penHome}–{m.penAway}p)
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

export default function DoubleElimApp() {
  const [de, setDe] = useState<DoubleElim | null>(null);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [tab, setTab] = useState<'bracket' | 'teams'>('bracket');

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(SAVE_KEY);
        setDe(saved ? (JSON.parse(saved) as DoubleElim) : createDoubleElim(DEFAULT_SEED));
      } catch {
        setDe(createDoubleElim(DEFAULT_SEED));
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (de) {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(de));
      } catch {
        /* ignore */
      }
    }
  }, [de]);

  const update = useCallback((next: DoubleElim) => setDe(next), []);

  if (!de) return null;

  const info = doubleElimInfo(de);
  const status = teamStatus(de);
  const alive = status.filter((s) => !s.eliminated).length;

  const nextLabel = (() => {
    for (const step of roundOrder(de)) {
      const matches =
        step.bracket === 'W'
          ? de.winners[step.round].matches
          : step.bracket === 'L'
            ? de.losers[step.round].matches
            : de.final;
      if (
        matches.some(
          (m) => m.home !== null && m.away !== null && m.homeGoals === null
        )
      ) {
        return step.label;
      }
    }
    return null;
  })();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8">
      <div className="bg-base-100 py-6">
        <div className="border-base-300 bg-base-100 flex flex-col gap-4 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            {!info.complete && nextLabel && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => update(simulateNextRound(de))}
              >
                <PiPlay className="h-4 w-4" aria-hidden="true" />
                Simulate {nextLabel}
              </button>
            )}
            {!info.complete && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => update(simulateAll(de))}
              >
                <PiFastForward className="h-4 w-4" aria-hidden="true" />
                Simulate tournament
              </button>
            )}
            <span className="bg-base-300 mx-1 h-5 w-px" aria-hidden="true" />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => update(createDoubleElim(seed))}
              title="Start a new bracket with the current seed"
            >
              <PiArrowCounterClockwise className="h-4 w-4" aria-hidden="true" />
              New tournament
            </button>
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
            <span className="ml-auto flex gap-1">
              <button
                type="button"
                className={`btn btn-xs ${tab === 'bracket' ? 'btn-primary' : ''}`}
                onClick={() => setTab('bracket')}
              >
                Bracket
              </button>
              <button
                type="button"
                className={`btn btn-xs ${tab === 'teams' ? 'btn-primary' : ''}`}
                onClick={() => setTab('teams')}
              >
                Teams
              </button>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span>
              {info.matchesPlayed} matches played · 128 clubs · double
              elimination · {alive} still alive
            </span>
            {info.complete && info.champion && (
              <span className="font-semibold">Champion: {info.champion}</span>
            )}
          </div>
        </div>
      </div>

      {info.complete && info.champion && (
        <div className="alert border-base-300 bg-base-100 mb-4 shadow">
          <span className="text-lg font-bold">🏆 {info.champion} win the cup</span>
        </div>
      )}

      {tab === 'bracket' && (
        <>
          <section className="mb-6">
            <h2 className="mb-2 text-sm font-bold tracking-wide uppercase">
              Grand final
            </h2>
            <div className="flex flex-wrap gap-2">
              {de.final.map((m, i) => (
                <div key={i}>
                  {i === 1 && (
                    <p className="mb-1 text-xs font-semibold opacity-60">
                      Bracket reset
                    </p>
                  )}
                  <MatchCard de={de} m={m} />
                </div>
              ))}
            </div>
          </section>
          <section className="mb-6">
            <h2 className="mb-2 text-sm font-bold tracking-wide uppercase">
              Winners bracket
            </h2>
            {de.winners.map((round) => (
              <div key={round.name} className="mb-4">
                <h3 className="mb-1 text-xs font-semibold opacity-60">
                  {round.name}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {round.matches.map((m, i) => (
                    <MatchCard key={i} de={de} m={m} />
                  ))}
                </div>
              </div>
            ))}
          </section>
          <section className="mb-6">
            <h2 className="mb-2 text-sm font-bold tracking-wide uppercase">
              Losers bracket
            </h2>
            {de.losers.map((round) => (
              <div key={round.name} className="mb-4">
                <h3 className="mb-1 text-xs font-semibold opacity-60">
                  {round.name}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {round.matches.map((m, i) => (
                    <MatchCard key={i} de={de} m={m} />
                  ))}
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      {tab === 'teams' && (
        <div className="card bg-base-100 overflow-x-auto shadow">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Seed</th>
                <th>Club</th>
                <th>Country</th>
                <th className="text-right">Rating</th>
                <th>P</th>
                <th>Losses</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {status.map((s) => {
                const c = de.clubs[s.club];
                return (
                  <tr key={s.club} className={s.champion ? 'font-semibold' : ''}>
                    <td>{c.seed}</td>
                    <td className="font-medium">{c.name}</td>
                    <td className="text-xs">{c.country}</td>
                    <td className="text-right font-mono text-xs">
                      {c.rating.toFixed(1)}
                    </td>
                    <td>{s.matchesPlayed}</td>
                    <td>{s.losses}</td>
                    <td className="text-xs">
                      {s.champion ? 'Champion' : s.eliminated ? 'Eliminated' : 'Alive'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
