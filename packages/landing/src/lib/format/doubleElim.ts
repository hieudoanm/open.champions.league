// Double-elimination cup — 128 seeded clubs, single-game matches at neutral
// venues. A club is eliminated only after TWO losses: losers of the winners
// bracket drop into the losers bracket; the losers-bracket winner faces the
// winners-bracket winner in the grand final (with a bracket-reset game if the
// losers side wins it). Pure functions, deterministic per-match simulation.

import cupParticipants from '@/data/participants128.json';
import type { Participant } from '@/lib/participants';
import type { RatedClub } from './simulate';
import { simulateKnockoutMatch } from './simulate';

export const DE_CLUBS = 128; // power of two required
const W_ROUNDS = 7; // log2(128)
const L_ROUNDS = 12; // 2 * W_ROUNDS - 2

export interface DeClub extends RatedClub {
  seed: number; // 1-based
}

type SlotRef =
  | { kind: 'seed'; seed: number }
  | { kind: 'winner' | 'loser'; bracket: 'W' | 'L'; round: number; match: number };

export interface DeMatch {
  home: number | null; // resolved club indices
  away: number | null;
  homeSource: SlotRef;
  awaySource: SlotRef;
  homeGoals: number | null;
  awayGoals: number | null;
  penHome: number | null;
  penAway: number | null;
  decidedBy: 'REGULATION' | 'EXTRA_TIME' | 'PENALTIES' | null;
}

export interface DeRound {
  name: string;
  matches: DeMatch[];
}

export interface DoubleElim {
  seed: number;
  clubs: DeClub[];
  winners: DeRound[];
  losers: DeRound[];
  /** Grand final: index 0 always exists; index 1 is the bracket-reset game. */
  final: DeMatch[];
}

export function doubleElimClubs(): DeClub[] {
  return (cupParticipants as Participant[])
    .slice(0, DE_CLUBS)
    .map((p, i) => ({
      id: p.id,
      name: p.name,
      country: p.association,
      rating: p.rating,
      seed: i + 1
    }));
}

const seedRef = (seed: number): SlotRef => ({ kind: 'seed', seed });
const feeder = (
  kind: 'winner' | 'loser',
  bracket: 'W' | 'L',
  round: number,
  match: number
): SlotRef => ({ kind, bracket, round, match });

function blankRound(name: string, count: number): DeRound {
  return {
    name,
    matches: Array.from({ length: count }, () => ({
      home: null,
      away: null,
      homeSource: seedRef(0),
      awaySource: seedRef(0),
      homeGoals: null,
      awayGoals: null,
      penHome: null,
      penAway: null,
      decidedBy: null
    }))
  };
}

const W_NAMES = [
  'Round of 128',
  'Round of 64',
  'Round of 32',
  'Round of 16',
  'Quarter-finals',
  'Semi-finals',
  'Final'
];

/** Build the full static bracket structure for 128 clubs. */
export function createDoubleElim(seed: number): DoubleElim {
  const clubs = doubleElimClubs();
  if (clubs.length !== DE_CLUBS) {
    throw new Error(`double elim requires ${DE_CLUBS} clubs`);
  }

  // Winners bracket — standard seeded knockout, seed i vs seed n+1-i in R1.
  const winners: DeRound[] = [];
  for (let r = 0; r < W_ROUNDS; r += 1) {
    const count = DE_CLUBS / 2 ** (r + 1);
    const round = blankRound(`W${r + 1} · ${W_NAMES[r]}`, count);
    round.matches.forEach((m, i) => {
      if (r === 0) {
        m.homeSource = seedRef(i);
        m.awaySource = seedRef(DE_CLUBS - 1 - i);
      } else {
        m.homeSource = feeder('winner', 'W', r - 1, 2 * i);
        m.awaySource = feeder('winner', 'W', r - 1, 2 * i + 1);
      }
    });
    winners.push(round);
  }

  // Losers bracket — for k winners rounds, losers rounds 1..2k-2:
  //   L1        : W1 losers pair adjacently among themselves
  //   L(odd)    : winners of previous L round vs losers of W((idx+1)/2 + 1)
  //   L(even>0) : consolidation — winners of previous L round pair adjacently
  const losers: DeRound[] = [];
  for (let l = 0; l < L_ROUNDS; l += 1) {
    let count: number;
    if (l === 0) count = DE_CLUBS / 4;
    else if (l % 2 === 1) count = losers[l - 1].matches.length;
    else count = losers[l - 1].matches.length / 2;
    const round = blankRound(`L${l + 1}`, count);
    round.matches.forEach((m, i) => {
      if (l === 0) {
        m.homeSource = feeder('loser', 'W', 0, 2 * i);
        m.awaySource = feeder('loser', 'W', 0, 2 * i + 1);
      } else if (l % 2 === 1) {
        const wRound = (l + 1) / 2;
        m.homeSource = feeder('winner', 'L', l - 1, i);
        m.awaySource = feeder('loser', 'W', wRound, i);
      } else {
        m.homeSource = feeder('winner', 'L', l - 1, 2 * i);
        m.awaySource = feeder('winner', 'L', l - 1, 2 * i + 1);
      }
    });
    losers.push(round);
  }

  const final: DeMatch[] = [
    {
      home: null,
      away: null,
      homeSource: feeder('winner', 'W', W_ROUNDS - 1, 0),
      awaySource: feeder('winner', 'L', L_ROUNDS - 1, 0),
      homeGoals: null,
      awayGoals: null,
      penHome: null,
      penAway: null,
      decidedBy: null
    }
  ];

  const de: DoubleElim = { seed, clubs, winners, losers, final };
  return resolve(de);
}

function resolveSlot(de: DoubleElim, ref: SlotRef): number | null {
  if (ref.kind === 'seed') return ref.seed;
  const source =
    ref.bracket === 'W'
      ? de.winners[ref.round].matches[ref.match]
      : de.losers[ref.round].matches[ref.match];
  if (source.homeGoals === null || source.home === null || source.away === null) {
    return null;
  }
  const homeWon =
    source.penHome !== null && source.penAway !== null
      ? source.penHome > source.penAway
      : (source.homeGoals as number) > (source.awayGoals as number);
  const winner = homeWon ? source.home : source.away;
  const loser = homeWon ? source.away : source.home;
  return ref.kind === 'winner' ? winner : loser;
}

/** Re-resolve every unresolved/invalidated slot after a mutation. */
export function resolve(de: DoubleElim): DoubleElim {
  for (const round of de.winners) {
    for (const m of round.matches) resolveMatch(de, m);
  }
  for (const round of de.losers) {
    for (const m of round.matches) resolveMatch(de, m);
  }
  for (const m of de.final) resolveMatch(de, m);
  return de;
}

function resolveMatch(de: DoubleElim, m: DeMatch): void {
  if (m.homeGoals !== null) return; // decided matches keep their clubs frozen
  m.home = resolveSlot(de, m.homeSource);
  m.away = resolveSlot(de, m.awaySource);
}

/** Chronological round order across both brackets (dependency-respecting). */
export function roundOrder(de: DoubleElim): { bracket: 'W' | 'L' | 'F'; round: number; label: string }[] {
  const order: { bracket: 'W' | 'L' | 'F'; round: number; label: string }[] = [];
  // W0 L0 W1 L1 L2 W2 L3 L4 W3 L5 L6 W4 L7 L8 W5 L9 L10 W6 L11 F
  for (let w = 0; w < W_ROUNDS; w += 1) {
    order.push({ bracket: 'W', round: w, label: de.winners[w].name });
    if (w === 0) {
      order.push({ bracket: 'L', round: 0, label: de.losers[0].name });
    } else {
      order.push({ bracket: 'L', round: 2 * w - 1, label: de.losers[2 * w - 1].name });
      if (2 * w < L_ROUNDS) {
        order.push({ bracket: 'L', round: 2 * w, label: de.losers[2 * w].name });
      }
    }
  }
  order.push({ bracket: 'F', round: 0, label: 'Grand final' });
  return order;
}

function matchPlayable(m: DeMatch): boolean {
  return m.home !== null && m.away !== null && m.homeGoals === null;
}

function simMatch(de: DoubleElim, m: DeMatch, key: string): void {
  if (!matchPlayable(m)) return;
  const home = de.clubs[m.home as number];
  const away = de.clubs[m.away as number];
  const score = simulateKnockoutMatch(home, away, `${de.seed}:${key}`, true);
  m.homeGoals = score.homeGoals;
  m.awayGoals = score.awayGoals;
  m.penHome = score.penHomeGoals ?? null;
  m.penAway = score.penAwayGoals ?? null;
  m.decidedBy = score.decidedBy;
}

/** Simulate the earliest unplayed round in chronological order. */
export function simulateNextRound(de: DoubleElim): DoubleElim {
  const next = structuredClone(de);
  resolve(next);
  for (const step of roundOrder(next)) {
    const matches =
      step.bracket === 'W'
        ? next.winners[step.round].matches
        : step.bracket === 'L'
          ? next.losers[step.round].matches
          : next.final;
    if (matches.some(matchPlayable)) {
      matches.forEach((m, i) =>
        simMatch(next, m, `${step.bracket}${step.round}m${i}`)
      );
      // Grand final: add the bracket-reset game if the losers-bracket side won.
      if (step.bracket === 'F') maybeAddReset(next);
      resolve(next);
      return next;
    }
  }
  // Only the possible reset game may remain.
  return maybeSimulateReset(next);
}

function maybeAddReset(de: DoubleElim): void {
  const gf = de.final[0];
  if (
    gf.homeGoals === null ||
    de.final.length > 1 ||
    gf.awayGoals === null
  ) {
    return;
  }
  const awayWon =
    gf.penHome !== null && gf.penAway !== null
      ? gf.penAway > gf.penHome
      : gf.awayGoals > gf.homeGoals;
  if (!awayWon) return; // winners-bracket club won — tournament over
  // Losers-bracket club won GF1: bracket reset — both now have one loss.
  de.final.push({
    home: gf.home,
    away: gf.away,
    homeSource: gf.homeSource,
    awaySource: gf.awaySource,
    homeGoals: null,
    awayGoals: null,
    penHome: null,
    penAway: null,
    decidedBy: null
  });
}

function maybeSimulateReset(de: DoubleElim): DoubleElim {
  if (de.final.length > 1 && matchPlayable(de.final[1])) {
    simMatch(de, de.final[1], 'F1reset');
  }
  return de;
}

/** Simulate the entire remaining tournament. */
export function simulateAll(de: DoubleElim): DoubleElim {
  let next = de;
  for (let guard = 0; guard < 64; guard += 1) {
    const after = simulateNextRound(next);
    if (after === next || JSON.stringify(after) === JSON.stringify(next)) break;
    next = after;
    if (doubleElimInfo(next).complete) break;
  }
  return next;
}

export interface DeTeamStatus {
  club: number;
  losses: number;
  eliminated: boolean;
  champion: boolean;
  matchesPlayed: number;
}

export function teamStatus(de: DoubleElim): DeTeamStatus[] {
  const rows: DeTeamStatus[] = de.clubs.map((_, club) => ({
    club,
    losses: 0,
    eliminated: false,
    champion: false,
    matchesPlayed: 0
  }));
  const all = [
    ...de.winners.flatMap((r) => r.matches),
    ...de.losers.flatMap((r) => r.matches),
    ...de.final
  ];
  for (const m of all) {
    if (m.homeGoals === null || m.home === null || m.away === null) continue;
    rows[m.home].matchesPlayed += 1;
    rows[m.away].matchesPlayed += 1;
    const homeWon =
      m.penHome !== null && m.penAway !== null
        ? m.penHome > m.penAway
        : m.homeGoals > (m.awayGoals as number);
    rows[homeWon ? m.away : m.home].losses += 1;
  }
  for (const row of rows) row.eliminated = row.losses >= 2;
  const info = doubleElimInfo(de);
  if (info.championClub !== null) rows[info.championClub].champion = true;
  return rows;
}

export function doubleElimInfo(de: DoubleElim) {
  const all = [
    ...de.winners.flatMap((r) => r.matches),
    ...de.losers.flatMap((r) => r.matches),
    ...de.final
  ];
  const played = all.filter((m) => m.homeGoals !== null).length;
  // Grand final decided and no pending reset means the tournament is over.
  const gf = de.final[de.final.length - 1];
  const gfDone = gf.homeGoals !== null;
  const resetPending = de.final.length === 1 && gfDone && (() => {
    const g = de.final[0];
    const awayWon =
      g.penHome !== null && g.penAway !== null
        ? (g.penAway as number) > (g.penHome as number)
        : (g.awayGoals as number) > (g.homeGoals as number);
    return awayWon;
  })();
  let championClub: number | null = null;
  if (gfDone && !resetPending) {
    const homeWon =
      gf.penHome !== null && gf.penAway !== null
        ? (gf.penHome as number) > (gf.penAway as number)
        : (gf.homeGoals as number) > (gf.awayGoals as number);
    championClub = homeWon ? gf.home : gf.away;
  }
  const complete = championClub !== null;
  return {
    seed: de.seed,
    matchesPlayed: played,
    matchesTotal: all.length,
    complete,
    championClub,
    champion: championClub !== null ? de.clubs[championClub].name : null
  };
}

/** Winner label helper for display. */
export function matchWinner(m: DeMatch): number | null {
  if (m.homeGoals === null || m.home === null || m.away === null) return null;
  const homeWon =
    m.penHome !== null && m.penAway !== null
      ? m.penHome > m.penAway
      : m.homeGoals > (m.awayGoals as number);
  return homeWon ? m.home : m.away;
}
