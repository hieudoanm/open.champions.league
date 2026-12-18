// Single round-robin league — 16 clubs, everyone plays everyone once
// (15 rounds, 120 matches). Circle-method scheduling, 3-1-0 scoring,
// deterministic per-match simulation. Pure functions, no I/O.

import leagueParticipants from '@/data/league_participants.json';
import type { Participant } from '@/lib/participants';

/** The 16 league participants (top-5-association slot allocation). */
export const LEAGUE_PARTICIPANTS = leagueParticipants as Participant[];
import type { RatedClub, Scoreline } from './simulate';
import { simulateLeagueMatch } from './simulate';

export const LEAGUE_CLUBS = 16;
export const LEAGUE_ROUNDS = 15;

export interface LeagueMatch {
  home: number;
  away: number;
  homeGoals: number | null;
  awayGoals: number | null;
}

export interface LeagueRound {
  number: number;
  matches: LeagueMatch[];
}

export interface League {
  seed: number;
  clubs: RatedClub[];
  rounds: LeagueRound[];
}

/** The 16 league participants as rated clubs (strongest first). */
export function leagueClubs(
  list: Participant[] = LEAGUE_PARTICIPANTS
): RatedClub[] {
  return [...list]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, LEAGUE_CLUBS)
    .map((p) => ({
      id: p.id,
      name: p.name,
      country: p.association,
      rating: p.rating
    }));
}

/**
 * Circle-method round robin: fix club 0, rotate the rest. Home/away
 * alternates by round parity and position — the standard Berger-table
 * arrangement.
 */
export function roundRobinSchedule(n: number): [number, number][][] {
  const rounds: [number, number][][] = [];
  const ring = Array.from({ length: n - 1 }, (_, i) => i + 1);
  for (let r = 0; r < n - 1; r += 1) {
    const left = [0, ...ring.slice(0, (n - 2) / 2)];
    const right = [...ring.slice((n - 2) / 2)].reverse();
    const matches: [number, number][] = [];
    for (let i = 0; i < n / 2; i += 1) {
      const a = left[i];
      const b = right[i];
      // Alternate orientation so clubs balance home/away across rounds.
      if ((r + i) % 2 === 0) matches.push([a, b]);
      else matches.push([b, a]);
    }
    rounds.push(matches);
    ring.unshift(ring.pop() as number);
  }
  return rounds;
}

/** Single round robin; when `double` is set the reverse fixtures are
 * appended as a second half (home/away swapped) — 30 rounds, 240 matches. */
export function createLeague(
  seed: number,
  clubs?: RatedClub[],
  double = false
): League {
  const list = clubs ?? leagueClubs();
  if (list.length !== LEAGUE_CLUBS) {
    throw new Error(`league requires ${LEAGUE_CLUBS} clubs, got ${list.length}`);
  }
  const first = roundRobinSchedule(LEAGUE_CLUBS);
  const schedule = double
    ? [...first, ...first.map((round) => round.map(([h, a]) => [a, h] as [number, number]))]
    : first;
  return {
    seed,
    clubs: list,
    rounds: schedule.map((matches, r) => ({
      number: r + 1,
      matches: matches.map(([home, away]) => ({
        home,
        away,
        homeGoals: null,
        awayGoals: null
      }))
    }))
  };
}

function applyResult(
  league: League,
  round: number,
  m: number,
  score: Scoreline
): League {
  const next = structuredClone(league);
  const match = next.rounds[round].matches[m];
  match.homeGoals = score.homeGoals;
  match.awayGoals = score.awayGoals;
  return next;
}

export function simulateLeagueMatchAt(
  league: League,
  round: number,
  m: number
): League {
  const match = league.rounds[round].matches[m];
  if (match.homeGoals !== null) return league;
  const home = league.clubs[match.home];
  const away = league.clubs[match.away];
  const score = simulateLeagueMatch(
    home,
    away,
    `${league.seed}:r${round}:m${m}`
  );
  return applyResult(league, round, m, score);
}

export function simulateLeagueRound(league: League, round: number): League {
  let next = league;
  for (let m = 0; m < league.rounds[round].matches.length; m += 1) {
    next = simulateLeagueMatchAt(next, round, m);
  }
  return next;
}

export function recordLeagueResult(
  league: League,
  round: number,
  m: number,
  homeGoals: number,
  awayGoals: number
): League {
  return applyResult(league, round, m, {
    homeGoals,
    awayGoals,
    decidedBy: 'REGULATION'
  });
}

export interface LeagueStanding {
  rank: number;
  club: number;
  name: string;
  country: string;
  rating: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  homePlayed: number;
  awayPlayed: number;
}

/** 3-1-0 scoring; tiebreaks: goal difference, goals for, rating. */
export function leagueStandings(league: League): LeagueStanding[] {
  const rows = league.clubs.map((c, i) => ({
    rank: 0,
    club: i,
    name: c.name,
    country: c.country,
    rating: c.rating,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    gf: 0,
    ga: 0,
    gd: 0,
    points: 0,
    homePlayed: 0,
    awayPlayed: 0
  }));
  for (const round of league.rounds) {
    for (const m of round.matches) {
      if (m.homeGoals === null || m.awayGoals === null) continue;
      const h = rows[m.home];
      const a = rows[m.away];
      h.played += 1;
      a.played += 1;
      h.homePlayed += 1;
      a.awayPlayed += 1;
      h.gf += m.homeGoals;
      h.ga += m.awayGoals;
      a.gf += m.awayGoals;
      a.ga += m.homeGoals;
      if (m.homeGoals > m.awayGoals) {
        h.wins += 1;
        h.points += 3;
        a.losses += 1;
      } else if (m.homeGoals < m.awayGoals) {
        a.wins += 1;
        a.points += 3;
        h.losses += 1;
      } else {
        h.draws += 1;
        a.draws += 1;
        h.points += 1;
        a.points += 1;
      }
    }
  }
  for (const r of rows) r.gd = r.gf - r.ga;
  rows.sort(
    (x, y) =>
      y.points - x.points ||
      y.gd - x.gd ||
      y.gf - x.gf ||
      y.rating - x.rating ||
      x.name.localeCompare(y.name)
  );
  rows.forEach((r, i) => {
    r.rank = i + 1;
  });
  return rows;
}

export function leagueInfo(league: League) {
  const played = league.rounds
    .flatMap((r) => r.matches)
    .filter((m) => m.homeGoals !== null).length;
  const total = league.rounds.reduce((sum, r) => sum + r.matches.length, 0);
  const complete = played === total;
  const firstUnplayed = league.rounds.findIndex((r) =>
    r.matches.some((m) => m.homeGoals === null)
  );
  return {
    seed: league.seed,
    matchesPlayed: played,
    matchesTotal: total,
    roundsTotal: league.rounds.length,
    currentRound: firstUnplayed === -1 ? null : firstUnplayed,
    complete,
    champion: complete ? leagueStandings(league)[0].name : null
  };
}
