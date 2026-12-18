'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  PiArrowCounterClockwise,
  PiDiceFive,
  PiDownloadSimple,
  PiFastForward,
  PiPlay,
  PiUploadSimple
} from 'react-icons/pi';
import type { League } from '@/lib/format/league';
import {
  createLeague,
  leagueInfo,
  leagueStandings,
  recordLeagueResult,
  simulateLeagueMatchAt,
  simulateLeagueRound
} from '@/lib/format/league';

const DEFAULT_SEED = 42;

export default function LeagueApp({ double = false }: { double?: boolean }) {
  const saveKey = double ? 'ucl-league-double-v1' : 'ucl-league-single-v1';
  const [league, setLeague] = useState<League | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seed, setSeed] = useState(DEFAULT_SEED);
  const [roundSel, setRoundSel] = useState(0);
  const [tab, setTab] = useState<'standings' | 'fixtures'>('standings');
  const fileRef = useRef<HTMLInputElement>(null);

  const update = useCallback((next: League) => {
    setBusy(true);
    setError(null);
    try {
      setLeague(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(saveKey);
        setLeague(saved ? (JSON.parse(saved) as League) : createLeague(DEFAULT_SEED, undefined, double));
      } catch {
        setLeague(createLeague(DEFAULT_SEED, undefined, double));
      }
    }, 0);
    return () => clearTimeout(id);
  }, [saveKey, double]);

  useEffect(() => {
    if (league) {
      try {
        localStorage.setItem(saveKey, JSON.stringify(league));
      } catch {
        /* ignore */
      }
    }
  }, [league, saveKey]);

  if (!league) return null;

  const info = leagueInfo(league);
  const standings = leagueStandings(league);
  const round = league.rounds[roundSel];

  const simulateAll = () => {
    let next = league;
    for (let r = 0; r < next.rounds.length; r += 1) {
      next = simulateLeagueRound(next, r);
    }
    update(next);
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8">
      <div className="bg-base-100 py-6">
        <div className="border-base-300 bg-base-100 flex flex-col gap-4 rounded-xl border p-4">
          <div className="flex flex-wrap items-center gap-2">
            {info.currentRound !== null && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={() => update(simulateLeagueRound(league, info.currentRound as number))}
              >
                <PiPlay className="h-4 w-4" aria-hidden="true" />
                Simulate Round {(info.currentRound as number) + 1}
              </button>
            )}
            {!info.complete && (
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={simulateAll}
                title="Simulate every remaining round"
              >
                <PiFastForward className="h-4 w-4" aria-hidden="true" />
                Simulate league
              </button>
            )}
            <span className="bg-base-300 mx-1 h-5 w-px" aria-hidden="true" />
            <button
              type="button"
              className="btn btn-neutral btn-sm"
              onClick={() => {
                const blob = new Blob([JSON.stringify(league)], {
                  type: 'application/json'
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `ucl-league-seed${league.seed}.json`;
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
              onClick={() => {
                update(createLeague(seed, undefined, double));
                setRoundSel(0);
              }}
              title="Start a new league with the current seed"
            >
              <PiArrowCounterClockwise className="h-4 w-4" aria-hidden="true" />
              New league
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
                    try {
                      if (typeof reader.result === 'string')
                        setLeague(JSON.parse(reader.result) as League);
                    } catch {
                      setError('invalid save file');
                    }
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
              {info.matchesPlayed}/{info.matchesTotal} matches · 16 clubs ·
              round robin{double ? ' (double)' : ''}
            </span>
            {info.complete && info.champion && (
              <span className="font-semibold">Champion: {info.champion}</span>
            )}
            {error && <span className="text-error font-semibold">{error}</span>}
          </div>
          <progress
            className="progress progress-primary w-full"
            value={info.matchesPlayed}
            max={info.matchesTotal}
          />
        </div>
      </div>

      {info.complete && info.champion && (
        <div className="alert border-base-300 bg-base-100 mb-4 shadow">
          <span className="text-lg font-bold">🏆 {info.champion} win the league</span>
        </div>
      )}

      <div className="mb-4 flex gap-1">
        <button
          type="button"
          className={`btn btn-xs ${tab === 'standings' ? 'btn-primary' : ''}`}
          onClick={() => setTab('standings')}
        >
          Standings
        </button>
        <button
          type="button"
          className={`btn btn-xs ${tab === 'fixtures' ? 'btn-primary' : ''}`}
          onClick={() => setTab('fixtures')}
        >
          Fixtures
        </button>
      </div>

      {tab === 'standings' && (
        <div className="card bg-base-100 overflow-x-auto shadow">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>#</th>
                <th>Club</th>
                <th>Country</th>
                <th>P</th>
                <th>W</th>
                <th>D</th>
                <th>L</th>
                <th>GF</th>
                <th>GA</th>
                <th>GD</th>
                <th className="text-right">Pts</th>
                <th className="text-right">H/A</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((s) => (
                <tr key={s.club} className={s.rank === 1 ? 'font-semibold' : ''}>
                  <td>{s.rank}</td>
                  <td className="font-medium">{s.name}</td>
                  <td className="text-xs">{s.country}</td>
                  <td>{s.played}</td>
                  <td>{s.wins}</td>
                  <td>{s.draws}</td>
                  <td>{s.losses}</td>
                  <td>{s.gf}</td>
                  <td>{s.ga}</td>
                  <td>{s.gd > 0 ? `+${s.gd}` : s.gd}</td>
                  <td className="text-right font-bold">{s.points}</td>
                  <td className="text-right text-xs">
                    {s.homePlayed}H/{s.awayPlayed}A
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'fixtures' && round && (
        <>
          <div className="mb-4 flex flex-wrap gap-1">
            {league.rounds.map((r, i) => (
              <button
                key={r.number}
                type="button"
                className={`btn btn-xs ${i === roundSel ? 'btn-primary' : ''}`}
                onClick={() => setRoundSel(i)}
              >
                {r.number}
              </button>
            ))}
          </div>
          <div className="card bg-base-100 shadow">
            <div className="card-body p-3">
              {round.matches.map((m, i) => (
                <LeagueMatchRow
                  key={i}
                  league={league}
                  roundIdx={roundSel}
                  matchIdx={i}
                  busy={busy}
                  onSim={() => update(simulateLeagueMatchAt(league, roundSel, i))}
                  onSave={(h, a) => update(recordLeagueResult(league, roundSel, i, h, a))}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function LeagueMatchRow({
  league,
  roundIdx,
  matchIdx,
  busy,
  onSim,
  onSave
}: {
  league: League;
  roundIdx: number;
  matchIdx: number;
  busy: boolean;
  onSim: () => void;
  onSave: (h: number, a: number) => void;
}) {
  const m = league.rounds[roundIdx].matches[matchIdx];
  const played = m.homeGoals !== null;
  const [hg, setHg] = useState('');
  const [ag, setAg] = useState('');
  const home = league.clubs[m.home];
  const away = league.clubs[m.away];

  return (
    <div className="border-base-300 flex flex-wrap items-center gap-x-3 gap-y-1 border-b py-2 last:border-0">
      <span className="w-8 text-xs">{matchIdx + 1}</span>
      <div className="min-w-0 flex-1">
        <div className={`${played && (m.homeGoals as number) > (m.awayGoals as number) ? 'font-bold' : ''}`}>
          {home.name}
        </div>
        <div className={`${played && (m.homeGoals as number) < (m.awayGoals as number) ? 'font-bold' : ''}`}>
          {away.name}
        </div>
      </div>
      {played ? (
        <span className="font-mono font-semibold">
          {m.homeGoals}–{m.awayGoals}
        </span>
      ) : (
        <span className="flex items-center gap-1">
          <input
            type="number"
            min={0}
            className="input input-xs w-10 px-1 text-center font-mono"
            value={hg}
            onChange={(e) => setHg(e.target.value)}
            disabled={busy}
          />
          <span>–</span>
          <input
            type="number"
            min={0}
            className="input input-xs w-10 px-1 text-center font-mono"
            value={ag}
            onChange={(e) => setAg(e.target.value)}
            disabled={busy}
          />
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy || hg === '' || ag === ''}
            onClick={() => onSave(Number(hg), Number(ag))}
          >
            Save
          </button>
          <button type="button" className="btn btn-xs" disabled={busy} onClick={onSim}>
            Sim
          </button>
        </span>
      )}
    </div>
  );
}
