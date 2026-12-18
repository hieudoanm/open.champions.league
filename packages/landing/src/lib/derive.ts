import type { Match, Round, Tournament } from './types';
import { ptsLabel } from './wasm';

/** Points each team had at the start of `roundIdx` (0-based). */
export function pointsBeforeRound(t: Tournament, roundIdx: number): number[] {
  const pts = t.teams.map(() => 0);
  for (let r = 0; r < roundIdx && r < t.rounds.length; r++) {
    for (const m of t.rounds[r].matches) {
      if (m.home_goals === null || m.away_goals === null) continue;
      if (m.home_goals > m.away_goals) {
        pts[m.home] += 1;
        pts[m.away] += 0;
      } else if (m.home_goals < m.away_goals) {
        pts[m.away] += 1;
      } else {
        pts[m.home] += 0.5;
        pts[m.away] += 0.5;
      }
    }
  }
  return pts;
}

export function matchPoints(m: Match): [number, number] {
  if (m.home_goals === null || m.away_goals === null) return [0, 0];
  if (m.home_goals > m.away_goals) return [1, 0];
  if (m.home_goals < m.away_goals) return [0, 1];
  return [0.5, 0.5];
}

export function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function fmtPts(n: number): string {
  return ptsLabel(n);
}

export function roundLabel(r: Round): string {
  return `Round ${r.number}`;
}
