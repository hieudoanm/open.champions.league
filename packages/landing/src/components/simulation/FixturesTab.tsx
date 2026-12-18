'use client';

import { useState } from 'react';
import type { Match, Round, Tournament } from '@/lib/types';
import { wasm, roundComplete } from '@/lib/wasm';
import { fmtPts, pointsBeforeRound } from '@/lib/derive';

interface Props {
  tournament: Tournament;
  stateJson: string;
  selected: number; // round number, -1 = latest
  onSelectRound: (n: number) => void;
  act: (fn: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
}

function ScoreInput({
  value,
  onCommit,
  disabled
}: {
  value: string;
  onCommit: (v: string) => void;
  disabled: boolean;
}) {
  return (
    <input
      className="input input-bordered input-xs w-12 text-center"
      value={value}
      disabled={disabled}
      inputMode="numeric"
      onChange={(e) =>
        onCommit(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))
      }
    />
  );
}

function MatchRow({
  m,
  num,
  homeName,
  awayName,
  homePts,
  awayPts,
  roundIdx,
  matchIdx,
  stateJson,
  act,
  busy,
  showPairingMeta
}: {
  m: Match;
  num: number;
  homeName: string;
  awayName: string;
  homePts: number;
  awayPts: number;
  roundIdx: number;
  matchIdx: number;
  stateJson: string;
  act: (fn: () => Promise<unknown>) => Promise<void>;
  busy: boolean;
  showPairingMeta: boolean;
}) {
  const [hg, setHg] = useState(
    m.home_goals === null ? '' : String(m.home_goals)
  );
  const [ag, setAg] = useState(
    m.away_goals === null ? '' : String(m.away_goals)
  );
  const played = m.home_goals !== null;

  const submit = () => {
    if (hg === '' || ag === '') return;
    void act(() =>
      wasm.recordResult(stateJson, roundIdx, matchIdx, Number(hg), Number(ag))
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-base-300 py-2 last:border-0">
      <span className="w-8 text-xs">{num}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span
            className={`truncate font-medium ${played && (m.home_goals ?? 0) > (m.away_goals ?? 0) ? 'font-bold' : ''}`}
          >
            {homeName}
          </span>
          <span className="text-xs">{fmtPts(homePts)}</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span
            className={`truncate font-medium ${played && (m.away_goals ?? 0) > (m.home_goals ?? 0) ? 'font-bold' : ''}`}
          >
            {awayName}
          </span>
          <span className="text-xs">{fmtPts(awayPts)}</span>
        </div>
      </div>
      {showPairingMeta && (
        <span className="flex gap-1">
          {m.floated && (
            <span className="badge badge-xs badge-neutral">float</span>
          )}
          {!m.same_group && (
            <span className="badge badge-xs badge-neutral">cross-group</span>
          )}
        </span>
      )}
      <div className="flex items-center gap-1">
        {played ? (
          <span className="font-mono text-sm font-bold">
            {m.home_goals}–{m.away_goals}
          </span>
        ) : (
          <>
            <ScoreInput value={hg} onCommit={setHg} disabled={busy} />
            <span className="">–</span>
            <ScoreInput value={ag} onCommit={setAg} disabled={busy} />
            <button
              className="btn btn-xs"
              disabled={busy || hg === '' || ag === ''}
              onClick={submit}
            >
              Set
            </button>
          </>
        )}
        <button
          className="btn btn-xs btn-primary"
          disabled={busy || played}
          onClick={() =>
            void act(() => wasm.simulateMatch(stateJson, roundIdx, matchIdx))
          }
        >
          {played ? '✓' : 'Sim'}
        </button>
      </div>
    </div>
  );
}

export default function FixturesTab({
  tournament,
  stateJson,
  selected,
  onSelectRound,
  act,
  busy
}: Props) {
  const rounds: Round[] = tournament.rounds;
  const idx = selected > 0 ? selected - 1 : rounds.length - 1;
  const round = rounds[idx];
  const before = pointsBeforeRound(tournament, idx);

  if (rounds.length === 0) {
    return (
      <div className="alert">
        <span>No fixtures yet — generate Round 1 from the Overview tab.</span>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">Round:</span>
        <div className="flex flex-wrap gap-1">
          {rounds.map((r) => (
            <button
              key={r.number}
              className={`btn btn-xs ${r.number === round?.number ? 'btn-primary' : ''}`}
              onClick={() => onSelectRound(r.number)}
            >
              {r.number}
            </button>
          ))}
        </div>
        {round && !roundComplete(round) && (
          <button
            className="btn btn-secondary btn-sm ml-auto"
            disabled={busy}
            onClick={() => void act(() => wasm.simulateRound(stateJson))}
          >
            Sim all remaining (
            {round.matches.length -
              round.matches.filter((m) => m.home_goals !== null).length}
            )
          </button>
        )}
      </div>

      {round && (
        <div className="card bg-base-100 shadow">
          <div className="card-body p-3">
            <div className="mb-1 flex items-center gap-2 text-sm">
              <span className="font-bold">Round {round.number}</span>
              <span className="badge badge-sm">
                {round.matches.filter((m) => m.home_goals !== null).length}/16
                played
              </span>
              {!roundComplete(round) && idx === rounds.length - 1 && (
                <span className="text-xs">
                  enter scores or simulate each match
                </span>
              )}
            </div>
            {round.matches
              .map((m, i) => ({ m, i }))
              .sort(
                (a, b) =>
                  Math.max(before[b.m.home], before[b.m.away]) -
                  Math.max(before[a.m.home], before[a.m.away])
              )
              .map(({ m, i }, pos) => (
                <MatchRow
                  key={i}
                  num={pos + 1}
                  m={m}
                  homeName={tournament.clubs[m.home].name}
                  awayName={tournament.clubs[m.away].name}
                  homePts={before[m.home]}
                  awayPts={before[m.away]}
                  roundIdx={idx}
                  matchIdx={i}
                  stateJson={stateJson}
                  act={act}
                  busy={busy}
                  showPairingMeta={false}
                />
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
