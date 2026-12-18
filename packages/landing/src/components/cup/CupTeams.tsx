'use client';

// Seeded team list for the cup — every club with its seed, rating, and
// tournament fate (eliminated in round X, still in, or champion).

import type { Club, Cup, CupMatch } from '@/lib/types';
import { tieLegsOf, tiesInRound } from './CupBracket';

function aggWinner(legs: CupMatch[]): number | null {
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
  const goals = new Map<number, number>();
  for (const leg of legs) {
    if (leg.home_goals === null || leg.away_goals === null) continue;
    if (leg.home !== null)
      goals.set(leg.home, (goals.get(leg.home) ?? 0) + leg.home_goals);
    if (leg.away !== null)
      goals.set(leg.away, (goals.get(leg.away) ?? 0) + leg.away_goals);
  }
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

interface TeamRow {
  club: number;
  seed: number;
  c: Club;
  played: number;
  wins: number;
  losses: number;
  draws: number;
  gf: number;
  ga: number;
  /** Round index eliminated in (0-based), 'finalist', 'champion', or null = still in. */
  fate: { kind: 'eliminated'; round: number } | { kind: 'finalist' } | { kind: 'champion' } | { kind: 'active' };
}

export default function CupTeams({ cup }: { cup: Cup }) {
  const rows: TeamRow[] = cup.clubs.map((c, club) => {
    const row: TeamRow = {
      club,
      seed: club + 1,
      c,
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      gf: 0,
      ga: 0,
      fate: { kind: 'active' }
    };
    for (const m of cup.rounds.flatMap((r) => r.matches)) {
      if (m.home_goals === null || m.away_goals === null) continue;
      const isHome = m.home === club;
      const isAway = m.away === club;
      if (!isHome && !isAway) continue;
      const for_ = isHome ? m.home_goals : m.away_goals;
      const against = isHome ? m.away_goals : m.home_goals;
      row.played += 1;
      row.gf += for_;
      row.ga += against;
      if (for_ > against) row.wins += 1;
      else if (for_ < against) row.losses += 1;
      else row.draws += 1;
    }
    return row;
  });

  // Fate: scan ties; a club is eliminated in the round it loses a tie.
  for (const row of rows) {
    for (let r = 0; r < cup.rounds.length; r += 1) {
      const count = tiesInRound(cup.rounds[r]);
      for (let t = 0; t < count; t += 1) {
        const legs = tieLegsOf(cup.rounds[r], t);
        const participants = legs.flatMap((l) => [l.home, l.away]);
        if (!participants.includes(row.club)) continue;
        const winner = aggWinner(legs);
        if (winner === null) continue;
        if (winner === row.club) {
          row.fate =
            r === cup.rounds.length - 1 ? { kind: 'champion' } : { kind: 'active' };
        } else {
          row.fate =
            r === cup.rounds.length - 1
              ? { kind: 'finalist' }
              : { kind: 'eliminated', round: r };
        }
      }
    }
  }

  const fateLabel = (row: TeamRow): string => {
    switch (row.fate.kind) {
      case 'champion':
        return 'Champion';
      case 'finalist':
        return 'Finalist';
      case 'eliminated':
        return cup.rounds[(row.fate as { round: number }).round].name;
      default:
        return '—';
    }
  };

  return (
    <div className="card bg-base-100 overflow-x-auto shadow">
      <table className="table table-sm">
        <thead>
          <tr>
            <th>Seed</th>
            <th>Club</th>
            <th>Country</th>
            <th className="text-right">Rating</th>
            <th>P</th>
            <th>W</th>
            <th>D</th>
            <th>L</th>
            <th>GF</th>
            <th>GA</th>
            <th>Fate</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.club}
              className={row.fate.kind === 'champion' ? 'font-semibold' : ''}
            >
              <td>{row.seed}</td>
              <td className="font-medium">{row.c.name}</td>
              <td className="text-xs">{row.c.country}</td>
              <td className="text-right font-mono text-xs">
                {row.c.attack.toFixed(1)}
              </td>
              <td>{row.played}</td>
              <td>{row.wins}</td>
              <td>{row.draws}</td>
              <td>{row.losses}</td>
              <td>{row.gf}</td>
              <td>{row.ga}</td>
              <td className="text-xs">{fateLabel(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
