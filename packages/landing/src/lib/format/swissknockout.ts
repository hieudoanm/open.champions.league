// Swiss + knockout format — 10 Swiss rounds (engine-side) feeding a
// top-8 single-elimination bracket: quarter-finals, semi-finals and final,
// all two-legged home-and-away ties decided by aggregate, then extra time
// and penalties in the second leg (no away-goals rule — same convention
// as the cup engine). Seeding follows the Swiss standings: rank 1 is the
// top seed; pairings are 1v8, 4v5, 2v7, 3v6 and the better seed hosts the
// second leg. Pure functions, no I/O.

import type { RatedClub, Scoreline } from './simulate';
import { simulateLeagueMatch } from './simulate';
import { clamp, createRng, poisson } from './random';

export const KO_ROUNDS = ['QF', 'SF', 'F'] as const;
export type KoRoundName = (typeof KO_ROUNDS)[number];

export interface QualifiedClub extends RatedClub {
  /** Swiss standing rank — 1 is the top seed. */
  rank: number;
}

export type DecidedBy = 'REGULATION' | 'EXTRA_TIME' | 'PENALTIES';

export interface KoLeg {
  /** Club indexes into `Knockout.clubs` — null while TBD. */
  home: number | null;
  away: number | null;
  homeGoals: number | null;
  awayGoals: number | null;
  etHome: number | null;
  etAway: number | null;
  penHome: number | null;
  penAway: number | null;
  decidedBy: DecidedBy | null;
}

export interface KoTie {
  id: string;
  round: KoRoundName;
  /** The two legs — index 0 is the first leg. */
  legs: KoLeg[];
}

export interface Knockout {
  seed: number;
  /** Exactly 8 clubs in seed order (index 0 = rank 1). */
  clubs: QualifiedClub[];
  ties: KoTie[];
}

const emptyLeg = (): KoLeg => ({
  home: null,
  away: null,
  homeGoals: null,
  awayGoals: null,
  etHome: null,
  etAway: null,
  penHome: null,
  penAway: null,
  decidedBy: null
});

/** QF pairings on seed indexes: 1v8, 4v5, 2v7, 3v6 (0-based). */
const QF_PAIRS: [number, number][] = [
  [0, 7],
  [3, 4],
  [1, 6],
  [2, 5]
];

/** Build the bracket from the top-8 Swiss qualifiers (any order — sorted
 *  by rank internally). */
export function buildKnockout(
  seed: number,
  qualifiers: QualifiedClub[]
): Knockout {
  if (qualifiers.length !== 8) {
    throw new Error(`knockout requires 8 qualifiers, got ${qualifiers.length}`);
  }
  const clubs = [...qualifiers].sort((a, b) => a.rank - b.rank);
  const ties: KoTie[] = [];

  // Quarter-finals — participants known, orient legs immediately.
  // Index order in `clubs` is seed order, so lower index = better seed.
  QF_PAIRS.forEach(([better, worse], i) => {
    const tie: KoTie = {
      id: `qf${i}`,
      round: 'QF',
      legs: [emptyLeg(), emptyLeg()]
    };
    orientTie(tie, better, worse);
    ties.push(tie);
  });

  // Semi-finals + final — participants TBD until earlier ties decide.
  ties.push({ id: 'sf0', round: 'SF', legs: [emptyLeg(), emptyLeg()] });
  ties.push({ id: 'sf1', round: 'SF', legs: [emptyLeg(), emptyLeg()] });
  ties.push({ id: 'f', round: 'F', legs: [emptyLeg(), emptyLeg()] });

  return { seed, clubs, ties };
}

/** Leg orientation: worse seed hosts leg 1, better seed hosts leg 2. */
function orientTie(tie: KoTie, betterIdx: number, worseIdx: number) {
  tie.legs[0].home = worseIdx;
  tie.legs[0].away = betterIdx;
  tie.legs[1].home = betterIdx;
  tie.legs[1].away = worseIdx;
}

/** The two participant club indexes of a tie (unordered), if decided. */
export function tieClubs(ko: Knockout, tie: KoTie): [number, number] | null {
  const leg = tie.legs[0];
  if (leg.home === null || leg.away === null) return null;
  return [leg.home, leg.away];
}

/** Goals scored by each participant across both legs. */
export function tieGoals(
  ko: Knockout,
  tie: KoTie
): { a: number; b: number; clubs: [number, number] } | null {
  const clubs = tieClubs(ko, tie);
  if (!clubs) return null;
  let ga = 0;
  let gb = 0;
  for (const leg of tie.legs) {
    if (leg.homeGoals === null || leg.awayGoals === null) return null;
    if (leg.home === clubs[0]) {
      ga += leg.homeGoals;
      gb += leg.awayGoals;
    } else {
      ga += leg.awayGoals;
      gb += leg.homeGoals;
    }
  }
  return { a: ga, b: gb, clubs };
}

/** Winner club index once the tie is decided, else null. */
export function tieWinner(ko: Knockout, tie: KoTie): number | null {
  const last = tie.legs[tie.legs.length - 1];
  if (last.homeGoals === null || last.awayGoals === null) return null;
  if (last.penHome !== null && last.penAway !== null) {
    return last.penHome > last.penAway
      ? (last.home as number)
      : (last.away as number);
  }
  const g = tieGoals(ko, tie);
  if (!g) return null;
  if (g.a === g.b) return null; // level aggregate, undecided
  return g.a > g.b ? g.clubs[0] : g.clubs[1];
}

/** Deterministic per-leg seed. */
function legSeed(ko: Knockout, tieId: string, leg: number): string {
  return `${ko.seed}:ko:${tieId}:l${leg}`;
}

/** Expected goals for a leg — same venue model as simulate.ts. */
function legLambda(club: RatedClub, opp: RatedClub, isHome: boolean): number {
  const att = Math.pow(club.rating / 72, 0.9);
  const def = Math.pow(opp.rating / 72, -0.7);
  const venue = isHome ? 1.32 : 0.78;
  return clamp(1.45 * att * def * venue, 0.05, 6.0);
}

/** Regulation scoreline for one leg (draws allowed — aggregate decides). */
function simulateLegScore(
  ko: Knockout,
  tie: KoTie,
  legIdx: number
): Scoreline {
  const leg = tie.legs[legIdx];
  const home = ko.clubs[leg.home as number];
  const away = ko.clubs[leg.away as number];
  return simulateLeagueMatch(home, away, legSeed(ko, tie.id, legIdx + 1));
}

/** Extra time then penalties — applied to the second leg when the
 *  aggregate is level (cup.rs `finish_drawn` convention, rating edge). */
function finishDrawnTie(ko: Knockout, tie: KoTie, legIdx: number) {
  const leg = tie.legs[legIdx];
  const home = ko.clubs[leg.home as number];
  const away = ko.clubs[leg.away as number];
  const rng = createRng(`${legSeed(ko, tie.id, legIdx + 1)}:decider`);
  // Advance the stream a little so ET differs from regulation.
  for (let i = 0; i < 8; i += 1) rng();

  const lh = legLambda(home, away, true);
  const la = legLambda(away, home, false);
  const etHome = Math.min(poisson(lh * 0.34, rng), 6);
  const etAway = Math.min(poisson(la * 0.34, rng), 6);
  if (etHome !== etAway) {
    return { etHome, etAway, penHome: null, penAway: null, decidedBy: 'EXTRA_TIME' as const };
  }

  const edgeH = clamp(0.73 + (home.rating - away.rating) / 400, 0.66, 0.8);
  const edgeA = clamp(0.73 + (away.rating - home.rating) / 400, 0.66, 0.8);
  let ph = 0;
  let pa = 0;
  for (let kick = 0; kick < 5; kick += 1) {
    if (rng() < edgeH) ph += 1;
    if (rng() < edgeA) pa += 1;
    const remaining = 4 - kick;
    if (ph > pa + remaining + 1 || pa > ph + remaining + 1) break;
  }
  while (ph === pa) {
    if (rng() < edgeH) ph += 1;
    if (rng() < edgeA) pa += 1;
  }
  return { etHome: 0, etAway: 0, penHome: ph, penAway: pa, decidedBy: 'PENALTIES' as const };
}

/** After the deciding leg is played and the aggregate is level, extend
 *  that leg with extra time / penalties so the tie is always decided. */
function maybeDecideTie(ko: Knockout, tieId: string, legIdx: number): Knockout {
  const next = structuredClone(ko);
  const nt = next.ties.find((t) => t.id === tieId) as KoTie;
  const last = nt.legs[nt.legs.length - 1];
  if (legIdx !== nt.legs.length - 1) return next;
  if (last.homeGoals === null || last.awayGoals === null) return next;
  if (last.penHome !== null && last.penAway !== null) return next;
  if (tieWinner(next, nt) !== null) return next;
  if (nt.legs[0].homeGoals === null) return next;

  const extra = finishDrawnTie(next, nt, legIdx);
  last.homeGoals += extra.etHome;
  last.awayGoals += extra.etAway;
  last.etHome = extra.etHome;
  last.etAway = extra.etAway;
  last.penHome = extra.penHome;
  last.penAway = extra.penAway;
  last.decidedBy = extra.decidedBy;
  return next;
}

/** Propagate decided tie winners into later-round slots and orient their
 *  legs by seed (lower `rank` hosts the second leg). */
function propagate(ko: Knockout): Knockout {
  const next = structuredClone(ko);
  for (const round of KO_ROUNDS) {
    next.ties
      .filter((t) => t.round === round)
      .forEach((tie, i) => {
        const winner = tieWinner(next, tie);
        if (winner === null || round === 'F') return;
        // QF ties feed SFs pairwise: qf0+qf1 → sf0, qf2+qf3 → sf1.
        const targetId = round === 'QF' ? `sf${Math.floor(i / 2)}` : 'f';
        const target = next.ties.find((t) => t.id === targetId);
        if (!target) return;
        const leg = target.legs[0];
        if (leg.home === null) {
          leg.home = winner;
        } else if (leg.away === null && leg.home !== winner) {
          leg.away = winner;
        }
        const a = leg.home;
        const b = leg.away;
        if (a !== null && b !== null) {
          const [better, worse] =
            next.clubs[a].rank <= next.clubs[b].rank ? [a, b] : [b, a];
          orientTie(target, better, worse);
        }
      });
  }
  return next;
}

/** Simulate one unplayed leg of a tie (no-op if played/TBD). */
export function simulateKoLeg(ko: Knockout, tieId: string, legIdx: number): Knockout {
  const tie = ko.ties.find((t) => t.id === tieId);
  if (!tie) return ko;
  const leg = tie.legs[legIdx];
  if (leg.home === null || leg.homeGoals !== null) return ko;
  const score = simulateLegScore(ko, tie, legIdx);
  let next = structuredClone(ko);
  const nt = next.ties.find((t) => t.id === tieId) as KoTie;
  const nl = nt.legs[legIdx];
  nl.homeGoals = score.homeGoals;
  nl.awayGoals = score.awayGoals;
  nl.etHome = score.etHomeGoals ?? null;
  nl.etAway = score.etAwayGoals ?? null;
  nl.penHome = score.penHomeGoals ?? null;
  nl.penAway = score.penAwayGoals ?? null;
  nl.decidedBy = score.decidedBy;
  next = maybeDecideTie(next, tieId, legIdx);
  return propagate(next);
}

/** Simulate every unplayed leg of every tie in a round. */
export function simulateKoRound(ko: Knockout, round: KoRoundName): Knockout {
  let next = ko;
  for (const tie of ko.ties.filter((t) => t.round === round)) {
    for (let l = 0; l < tie.legs.length; l += 1) {
      next = simulateKoLeg(next, tie.id, l);
    }
  }
  return next;
}

/** Record a manual scoreline for one leg; level aggregates on the
 *  decider are auto-settled by simulated ET/pens. */
export function recordKoLeg(
  ko: Knockout,
  tieId: string,
  legIdx: number,
  homeGoals: number,
  awayGoals: number
): Knockout {
  const tie = ko.ties.find((t) => t.id === tieId);
  if (!tie) return ko;
  const leg = tie.legs[legIdx];
  if (leg.home === null || leg.homeGoals !== null) return ko;
  let next = structuredClone(ko);
  const nt = next.ties.find((t) => t.id === tieId) as KoTie;
  const nl = nt.legs[legIdx];
  nl.homeGoals = homeGoals;
  nl.awayGoals = awayGoals;
  nl.etHome = null;
  nl.etAway = null;
  nl.penHome = null;
  nl.penAway = null;
  nl.decidedBy = 'REGULATION';
  next = maybeDecideTie(next, tieId, legIdx);
  return propagate(next);
}

export interface KoInfo {
  seed: number;
  tiesTotal: number;
  tiesDecided: number;
  legsPlayed: number;
  legsTotal: number;
  complete: boolean;
  champion: string | null;
}

export function knockoutInfo(ko: Knockout): KoInfo {
  const legs = ko.ties.flatMap((t) => t.legs);
  const legsPlayed = legs.filter((l) => l.homeGoals !== null).length;
  const decided = ko.ties.filter((t) => tieWinner(ko, t) !== null).length;
  const finalTie = ko.ties.find((t) => t.round === 'F');
  const championIdx = finalTie ? tieWinner(ko, finalTie) : null;
  return {
    seed: ko.seed,
    tiesTotal: ko.ties.length,
    tiesDecided: decided,
    legsPlayed,
    legsTotal: legs.length,
    complete: championIdx !== null,
    champion: championIdx !== null ? ko.clubs[championIdx].name : null
  };
}
