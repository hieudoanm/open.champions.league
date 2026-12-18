'use client';

// Classic bracket view for the cup — adapted from open.fifa.world.cup's
// BracketView: horizontal round columns, cards centered between their
// feeder ties, SVG elbow connectors. Each node is a two-legged tie
// (single match for the final).

import { useMemo, useState } from 'react';
import type { Club, Cup, CupMatch } from '@/lib/types';

const ROW_HEIGHT = 96;
const COLUMN_PITCH = 300;
const CARD_WIDTH = 260;
const CARD_HEIGHT = 76;
const HEADER_SPACE = 40;
const BOTTOM_SPACE = 40;

interface BracketTie {
  round: number;
  tie: number;
  legs: CupMatch[];
}

/** The legs of tie `t` in a round — final round is a single leg. */
export function tieLegsOf(round: { matches: CupMatch[] }, t: number): CupMatch[] {
  if (round.matches.length === 1) return [round.matches[0]];
  return [round.matches[2 * t], round.matches[2 * t + 1]];
}

export function tiesInRound(round: { matches: CupMatch[] }): number {
  return round.matches.length === 1 ? 1 : round.matches.length / 2;
}

function aggGoals(legs: CupMatch[]): Map<number, number> {
  const goals = new Map<number, number>();
  for (const leg of legs) {
    if (leg.home_goals === null || leg.away_goals === null) continue;
    if (leg.home !== null)
      goals.set(leg.home, (goals.get(leg.home) ?? 0) + leg.home_goals);
    if (leg.away !== null)
      goals.set(leg.away, (goals.get(leg.away) ?? 0) + leg.away_goals);
  }
  return goals;
}

function winnerOf(legs: CupMatch[]): number | null {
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
  const goals = aggGoals(legs);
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

function TieNode({
  tie,
  clubs,
  selected,
  onSelect
}: {
  tie: BracketTie;
  clubs: Club[];
  selected: boolean;
  onSelect?: (round: number, tie: number) => void;
}) {
  const winner = winnerOf(tie.legs);
  const goals = aggGoals(tie.legs);
  // Participants in seed order for stable display.
  const participants = [...new Set(tie.legs.flatMap((l) => [l.home, l.away]))]
    .filter((x): x is number => x !== null)
    .slice(0, 2)
    .sort((a, b) => a - b);
  const legScore = (club: number) =>
    tie.legs
      .map((l) => {
        if (l.home_goals === null) return '·';
        if (l.home === club) return String(l.home_goals);
        return String(l.away_goals);
      })
      .join(' ');

  return (
    <button
      type="button"
      onClick={() => onSelect?.(tie.round, tie.tie)}
      className={`border-base-300 bg-base-100 w-full rounded-lg border p-2 text-left text-xs shadow-sm transition-colors ${
        selected ? 'border-primary ring-primary/30 ring-2' : 'hover:border-primary'
      }`}
      style={{ height: CARD_HEIGHT }}>
      {participants.length === 0 ? (
        <span className="opacity-40">TBD</span>
      ) : (
        participants.map((club) => (
          <div key={club} className="flex items-baseline gap-1.5">
            <span
              className={`flex-1 truncate ${
                winner === club ? 'font-bold' : winner !== null ? 'opacity-60' : ''
              }`}>
              {clubs[club].name}
            </span>
            <span className="font-mono opacity-50">{legScore(club)}</span>
            <span className="w-5 text-right font-mono font-semibold">
              {goals.get(club) ?? ''}
            </span>
          </div>
        ))
      )}
      {participants.length === 1 && (
        <div className="opacity-40">TBD</div>
      )}
      {tie.legs[tie.legs.length - 1].decided_by === 'penalties' && (
        <div className="mt-0.5 font-mono opacity-60">
          pens {tie.legs[tie.legs.length - 1].pen_home}–
          {tie.legs[tie.legs.length - 1].pen_away}
        </div>
      )}
      {tie.legs[tie.legs.length - 1].decided_by === 'extra_time' && (
        <div className="mt-0.5 opacity-60">aet</div>
      )}
    </button>
  );
}

export default function CupBracket({
  cup,
  selected,
  onSelect
}: {
  cup: Cup;
  selected?: { round: number; tie: number } | null;
  onSelect?: (round: number, tie: number) => void;
}) {
  const [startRound, setStartRound] = useState(0);

  const visibleRounds = useMemo(
    () => cup.rounds.map((_, i) => i).slice(startRound),
    [cup, startRound]
  );

  // Y centre of every tie: base round by tie order, later rounds centred
  // between their two feeder ties (tie t feeds tie floor(t/2) next round).
  const positions = useMemo(() => {
    const values = new Map<string, number>();
    const baseRound = visibleRounds[0];
    for (const r of visibleRounds) {
      const count = tiesInRound(cup.rounds[r]);
      for (let t = 0; t < count; t += 1) {
        const key = `${r}:${t}`;
        if (r === baseRound) {
          values.set(key, t * ROW_HEIGHT + ROW_HEIGHT / 2 + 48);
        } else {
          const first = values.get(`${r - 1}:${t * 2}`);
          const second = values.get(`${r - 1}:${t * 2 + 1}`);
          if (first !== undefined && second !== undefined) {
            values.set(key, (first + second) / 2);
          } else if (first !== undefined) {
            values.set(key, first);
          }
        }
      }
    }
    return values;
  }, [cup, visibleRounds]);

  const centers = [...positions.values()];
  const minCenter = Math.min(...centers);
  const maxCenter = Math.max(...centers);
  const yShift = HEADER_SPACE + CARD_HEIGHT / 2 - minCenter;
  const viewWidth = visibleRounds.length * COLUMN_PITCH;
  const viewHeight =
    maxCenter - minCenter + CARD_HEIGHT + HEADER_SPACE + BOTTOM_SPACE;

  // Elbow connectors: tie t in round r → tie floor(t/2) in round r+1.
  const connectors: string[] = [];
  for (const r of visibleRounds) {
    if (r + 1 >= cup.rounds.length || !visibleRounds.includes(r + 1)) continue;
    const count = tiesInRound(cup.rounds[r]);
    const column = visibleRounds.indexOf(r);
    for (let t = 0; t < count; t += 1) {
      const y1 = positions.get(`${r}:${t}`);
      const y2 = positions.get(`${r + 1}:${Math.floor(t / 2)}`);
      if (y1 === undefined || y2 === undefined) continue;
      const x1 = column * COLUMN_PITCH + CARD_WIDTH;
      const x2 = (column + 1) * COLUMN_PITCH;
      const middle = x1 + (COLUMN_PITCH - CARD_WIDTH) / 2;
      connectors.push(`M ${x1} ${y1 + yShift} H ${middle} V ${y2 + yShift} H ${x2}`);
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-1 text-xs font-semibold">Bracket from:</span>
        {cup.rounds.map((r, i) => (
          <button
            key={r.number}
            type="button"
            className={`btn btn-xs ${i === startRound ? 'btn-neutral' : 'btn-outline'}`}
            onClick={() => setStartRound(i)}>
            {r.name}
          </button>
        ))}
      </div>
      <div className="border-base-300 bg-base-200/50 overflow-auto rounded-2xl border p-4">
        <div className="relative" style={{ width: viewWidth, height: viewHeight }}>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            width={viewWidth}
            height={viewHeight}>
            {connectors.map((path) => (
              <path
                key={path}
                d={path}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.22"
                strokeWidth="1.5"
              />
            ))}
          </svg>
          {visibleRounds.map((r, column) => (
            <div key={r}>
              <h2
                className="text-base-content/60 absolute text-xs font-bold tracking-wide uppercase"
                style={{ left: column * COLUMN_PITCH, top: 4, width: CARD_WIDTH }}>
                {cup.rounds[r].name}
              </h2>
              {Array.from({ length: tiesInRound(cup.rounds[r]) }, (_, t) => {
                const y = positions.get(`${r}:${t}`);
                if (y === undefined) return null;
                return (
                  <div
                    key={t}
                    className="absolute"
                    style={{
                      left: column * COLUMN_PITCH,
                      top: y - CARD_HEIGHT / 2 + yShift,
                      width: CARD_WIDTH
                    }}>
                    <TieNode
                      tie={{ round: r, tie: t, legs: tieLegsOf(cup.rounds[r], t) }}
                      clubs={cup.clubs}
                      selected={selected?.round === r && selected?.tie === t}
                      onSelect={onSelect}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
