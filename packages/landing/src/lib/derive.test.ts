import { describe, expect, it } from 'vitest';
import { fmt, fmtPts, matchPoints, pointsBeforeRound } from './derive';
import type { Match, Tournament } from './types';

function mkMatch(
  home: number,
  away: number,
  hg: number | null,
  ag: number | null
): Match {
  return {
    home,
    away,
    home_goals: hg,
    away_goals: ag,
    same_group: true,
    floated: false
  };
}

function mkTournament(rounds: Match[][]): Tournament {
  return {
    name: 'Test',
    seed: 1,
    clubs: Array.from({ length: 32 }, (_, i) => ({
      id: `c${i}`,
      name: `Club ${i}`,
      country: 'X',
      coefficient: 50 - i,
      attack: 1,
      defence: 1
    })),
    teams: Array.from({ length: 32 }, () => ({
      points: 0,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      gf: 0,
      ga: 0,
      opponents: [],
      venues: [],
      floats: 0
    })),
    rounds: rounds.map((matches, i) => ({ number: i + 1, matches })),
    rounds_total: 15,
    rng_state: 0
  };
}

describe('matchPoints', () => {
  it('scores 1/0.5/0 correctly', () => {
    expect(matchPoints(mkMatch(0, 1, 2, 1))).toEqual([1, 0]);
    expect(matchPoints(mkMatch(0, 1, 1, 2))).toEqual([0, 1]);
    expect(matchPoints(mkMatch(0, 1, 1, 1))).toEqual([0.5, 0.5]);
    expect(matchPoints(mkMatch(0, 1, null, null))).toEqual([0, 0]);
  });
});

describe('pointsBeforeRound', () => {
  it('returns zeros before any rounds', () => {
    const t = mkTournament([]);
    expect(pointsBeforeRound(t, 0)).toEqual(Array(32).fill(0));
  });

  it('accumulates points from completed earlier rounds only', () => {
    const t = mkTournament([
      [mkMatch(0, 1, 2, 0), mkMatch(2, 3, 1, 1)],
      [mkMatch(0, 2, null, null)]
    ]);
    const before = pointsBeforeRound(t, 1);
    expect(before[0]).toBe(1); // won R1
    expect(before[1]).toBe(0); // lost R1
    expect(before[2]).toBe(0.5); // drew R1
    expect(before[3]).toBe(0.5);
  });

  it('ignores unplayed matches in earlier rounds', () => {
    const t = mkTournament([[mkMatch(0, 1, null, null)]]);
    expect(pointsBeforeRound(t, 1)[0]).toBe(0);
  });
});

describe('formatting', () => {
  it('formats points to one decimal', () => {
    expect(fmtPts(1)).toBe('1.0');
    expect(fmtPts(2.5)).toBe('2.5');
    expect(fmt(3)).toBe('3');
    expect(fmt(1.5)).toBe('1.5');
  });
});
