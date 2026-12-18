'use client';

// Knockout bracket for the Swiss+knockout format — three round columns
// (QF/SF/F), each tie shown as a card with both legs, aggregate score and
// per-leg simulate/manual-entry controls.

import { useState } from 'react';
import { PiPlay } from 'react-icons/pi';
import {
  KO_ROUNDS,
  knockoutInfo,
  tieClubs,
  tieGoals,
  tieWinner,
  type Knockout,
  type KoRoundName,
  type KoTie
} from '@/lib/format/swissknockout';

function clubName(ko: Knockout, idx: number | null): string {
  if (idx === null) return 'TBD';
  const c = ko.clubs[idx];
  return `#${c.rank} ${c.name}`;
}

function LegRow({
  ko,
  tie,
  legIdx,
  busy,
  onSim,
  onRecord
}: {
  ko: Knockout;
  tie: KoTie;
  legIdx: number;
  busy: boolean;
  onSim: (tieId: string, legIdx: number) => void;
  onRecord: (tieId: string, legIdx: number, h: number, a: number) => void;
}) {
  const [h, setH] = useState('');
  const [a, setA] = useState('');
  const leg = tie.legs[legIdx];

  if (leg.home === null || leg.away === null) {
    return <div className="text-base-content px-2 py-1 text-xs">TBD</div>;
  }
  const played = leg.homeGoals !== null;
  const home = ko.clubs[leg.home];
  const away = ko.clubs[leg.away];

  return (
    <div className="flex items-center gap-2 px-2 py-1 text-xs">
      <span className="w-4 shrink-0 font-mono opacity-60">L{legIdx + 1}</span>
      <span className="min-w-0 flex-1 truncate">
        {home.name} <span className="font-semibold">vs</span> {away.name}
      </span>
      {played ? (
        <span className="font-mono font-semibold whitespace-nowrap">
          {leg.homeGoals}–{leg.awayGoals}
          {leg.decidedBy === 'EXTRA_TIME' && (
            <span className="font-normal"> (aet)</span>
          )}
          {leg.decidedBy === 'PENALTIES' && (
            <span className="font-normal">
              {' '}
              ({leg.penHome}–{leg.penAway} pens)
            </span>
          )}
        </span>
      ) : (
        <span className="flex items-center gap-1">
          <input
            type="number"
            min={0}
            max={12}
            className="input input-xs w-9"
            placeholder="H"
            value={h}
            onChange={(e) => setH(e.target.value)}
          />
          <input
            type="number"
            min={0}
            max={12}
            className="input input-xs w-9"
            placeholder="A"
            value={a}
            onChange={(e) => setA(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-xs"
            disabled={busy || h === '' || a === ''}
            onClick={() => {
              onRecord(tie.id, legIdx, Number(h), Number(a));
              setH('');
              setA('');
            }}
          >
            Set
          </button>
          <button
            type="button"
            className="btn btn-primary btn-xs"
            disabled={busy}
            onClick={() => onSim(tie.id, legIdx)}
            title="Simulate this leg"
          >
            <PiPlay className="h-3 w-3" aria-hidden="true" />
          </button>
        </span>
      )}
    </div>
  );
}

function TieCard({
  ko,
  tie,
  busy,
  onSim,
  onSimRound,
  onRecord
}: {
  ko: Knockout;
  tie: KoTie;
  busy: boolean;
  onSim: (tieId: string, legIdx: number) => void;
  onSimRound: (round: KoRoundName) => void;
  onRecord: (tieId: string, legIdx: number, h: number, a: number) => void;
}) {
  const clubs = tieClubs(ko, tie);
  const winner = tieWinner(ko, tie);
  const agg = tieGoals(ko, tie);
  const playedLegs = tie.legs.filter((l) => l.homeGoals !== null).length;

  return (
    <div className="border-base-300 bg-base-100 rounded-xl border p-3 shadow">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs font-bold tracking-wide uppercase">
          {tie.round}
        </span>
        <button
          type="button"
          className="btn btn-xs"
          disabled={busy || playedLegs === tie.legs.length}
          onClick={() => onSimRound(tie.round)}
        >
          <PiPlay className="h-3 w-3" aria-hidden="true" />
          Sim {tie.round}
        </button>
      </div>
      {clubs ? (
        <div className="mb-1 flex flex-col gap-0.5 text-sm">
          {clubs.map((idx) => (
            <div key={idx} className="flex items-baseline gap-2">
              <span className={`flex-1 truncate ${winner === idx ? 'font-bold' : ''}`}>
                {clubName(ko, idx)}
              </span>
              <span className="font-mono text-xs font-semibold">
                {agg ? agg.clubs[0] === idx ? agg.a : agg.b : ''}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-base-content mb-1 text-xs">Awaiting previous round</p>
      )}
      <div className="divide-base-300 divide-y">
        {tie.legs.map((_, i) => (
          <LegRow
            key={i}
            ko={ko}
            tie={tie}
            legIdx={i}
            busy={busy}
            onSim={onSim}
            onRecord={onRecord}
          />
        ))}
      </div>
    </div>
  );
}

export default function KnockoutTab({
  ko,
  busy,
  onSimLeg,
  onSimRound,
  onRecordLeg
}: {
  ko: Knockout;
  busy: boolean;
  onSimLeg: (tieId: string, legIdx: number) => void;
  onSimRound: (round: KoRoundName) => void;
  onRecordLeg: (tieId: string, legIdx: number, h: number, a: number) => void;
}) {
  const info = knockoutInfo(ko);

  if (info.complete && info.champion) {
    return (
      <div className="alert border-base-300 bg-base-100 alert-success shadow">
        <span>🏆 {info.champion} are champions</span>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {KO_ROUNDS.map((round) => (
        <div key={round} className="flex flex-col gap-3">
          <h3 className="text-sm font-bold tracking-wide uppercase">{round}</h3>
          {ko.ties
            .filter((t) => t.round === round)
            .map((tie) => (
              <TieCard
                key={tie.id}
                ko={ko}
                tie={tie}
                busy={busy}
                onSim={onSimLeg}
                onSimRound={onSimRound}
                onRecord={onRecordLeg}
              />
            ))}
        </div>
      ))}
    </div>
  );
}
