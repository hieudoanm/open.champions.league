'use client';

import { useRef, useState } from 'react';
import {
  PiArrowCounterClockwise,
  PiDiceFive,
  PiDownloadSimple,
  PiFastForward,
  PiPlay,
  PiUploadSimple
} from 'react-icons/pi';
import type { Tournament, TournamentInfo } from '@/lib/types';
import {
  currentRound,
  currentRoundIndex,
  playedCount,
  roundComplete
} from '@/lib/wasm';

interface Props {
  tournament: Tournament | null;
  info: TournamentInfo | null;
  busy: boolean;
  error: string | null;
  onGenerate: () => void;
  onSimulateRound: () => void;
  onSimulateAll: () => void;
  onExport: () => void;
  onNewTournament: (seed: number) => void;
  onImportFile: (file: File) => void;
  /** Format line under the seed input (e.g. "32 clubs · 15 rounds"). */
  metaLabel?: string;
  /** Hide the "Champion:" status (e.g. Swiss phase feeds a knockout). */
  suppressChampion?: boolean;
}

export default function Controls({
  tournament,
  info,
  busy,
  error,
  onGenerate,
  onSimulateRound,
  onSimulateAll,
  onExport,
  onNewTournament,
  onImportFile,
  metaLabel = '32 Opta participants · 15 rounds · 240 matches',
  suppressChampion = false
}: Props) {
  const [seed, setSeed] = useState(42);
  const fileRef = useRef<HTMLInputElement>(null);

  const round = tournament ? currentRound(tournament) : null;
  const roundIdx = tournament ? currentRoundIndex(tournament) : 0;
  const canGenerate =
    !!tournament &&
    tournament.rounds_total > 0 &&
    (!round || roundComplete(round)) &&
    roundIdx < tournament.rounds_total;
  const allDone = !!info?.complete;
  const playedTotal = tournament
    ? tournament.rounds.reduce(
        (n, r) => n + r.matches.filter((m) => m.home_goals !== null).length,
        0
      )
    : 0;

  return (
    <div className="bg-base-100 px-4 py-6">
      <div className="border-base-300 bg-base-100 flex flex-col gap-4 rounded-xl border p-4">
        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!canGenerate || busy || !tournament}
            onClick={onGenerate}
          >
            <PiPlay className="h-4 w-4" aria-hidden="true" />
            {round ? `Generate Round ${roundIdx + 1}` : 'Generate Round 1'}
          </button>
          {round && !roundComplete(round) && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={onSimulateRound}
            >
              <PiPlay className="h-4 w-4" aria-hidden="true" />
              Simulate Round {round.number}
            </button>
          )}
          {!allDone && tournament && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={onSimulateAll}
              title="Generate and simulate every remaining round"
            >
              <PiFastForward className="h-4 w-4" aria-hidden="true" />
              Simulate tournament
            </button>
          )}
          <span className="bg-base-300 mx-1 h-5 w-px" aria-hidden="true" />
          <button
            type="button"
            className="btn btn-neutral btn-sm"
            disabled={!tournament}
            onClick={onExport}
          >
            <PiDownloadSimple className="h-4 w-4" aria-hidden="true" />
            Export
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            onClick={() => onNewTournament(seed)}
            title="Start a new tournament with the current seed"
          >
            <PiArrowCounterClockwise className="h-4 w-4" aria-hidden="true" />
            New tournament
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
              if (f) onImportFile(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* Seed */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex items-center gap-2 text-xs">
            <span className="text-base-content font-semibold">Seed</span>
            <input
              type="number"
              className="input input-xs w-28 font-mono"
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
          <span className="text-base-content text-xs">{metaLabel}</span>
        </div>

        {/* Status */}
        <div className="text-base-content flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span>
            {playedTotal}/{tournament ? tournament.rounds_total * 16 : 240}{' '}
            matches
            {round && !roundComplete(round) && (
              <>
                {' '}
                · Round {round.number}: {playedCount(round)}/16 played
              </>
            )}
            {tournament && ` · ${roundIdx}/${tournament.rounds_total} rounds`}
          </span>
          {allDone && info?.champion && !suppressChampion && (
            <span className="text-base-content font-semibold">
              Champion: {info.champion}
            </span>
          )}
          {error && <span className="text-error font-semibold">{error}</span>}
        </div>
        {tournament && (
          <progress
            className="progress progress-primary w-full"
            value={roundIdx}
            max={tournament.rounds_total}
          />
        )}
      </div>
    </div>
  );
}
