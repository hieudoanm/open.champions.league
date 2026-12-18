// Shared Poisson match simulation driven by Opta attack/defence ratings.
// Same goal model as the Rust swiss engine (matchsim.rs):
//   lambda = 1.45 * (attack/72)^0.9 * (oppDefence/72)^-0.7 * venue

import { clamp, createRng, poisson } from './random';

const BASE_LAMBDA = 1.45;
const HOME_BOOST = 1.32;
const AWAY_DAMP = 0.78;
const RATING_NORM = 72.0;
const MAX_GOALS = 12;

export interface RatedClub {
  id: string;
  name: string;
  country: string;
  rating: number;
}

export interface Scoreline {
  homeGoals: number;
  awayGoals: number;
  /** Set when a knockout match needed extra time. */
  etHomeGoals?: number;
  etAwayGoals?: number;
  /** Set when a knockout match went to penalties. */
  penHomeGoals?: number;
  penAwayGoals?: number;
  decidedBy: 'REGULATION' | 'EXTRA_TIME' | 'PENALTIES';
}

export function expectedGoals(
  attack: number,
  oppDefence: number,
  isHome: boolean
): number {
  const att = Math.pow(attack / RATING_NORM, 0.9);
  const def = Math.pow(oppDefence / RATING_NORM, -0.7);
  const venue = isHome ? HOME_BOOST : AWAY_DAMP;
  return clamp(BASE_LAMBDA * att * def * venue, 0.05, 6.0);
}

/** League-style simulation — draws allowed. */
export function simulateLeagueMatch(
  home: RatedClub,
  away: RatedClub,
  seed: string
): Scoreline {
  const rng = createRng(seed);
  const lh = expectedGoals(home.rating, away.rating, true);
  const la = expectedGoals(away.rating, home.rating, false);
  return {
    homeGoals: Math.min(poisson(lh, rng), MAX_GOALS),
    awayGoals: Math.min(poisson(la, rng), MAX_GOALS),
    decidedBy: 'REGULATION'
  };
}

/** Cup-style simulation — always decisive: extra time, then penalties. */
export function simulateKnockoutMatch(
  home: RatedClub,
  away: RatedClub,
  seed: string,
  neutralVenue = false
): Scoreline {
  const rng = createRng(seed);
  const lh = neutralVenue
    ? clamp(BASE_LAMBDA * Math.pow(home.rating / RATING_NORM, 0.9) * Math.pow(away.rating / RATING_NORM, -0.7), 0.05, 6.0)
    : expectedGoals(home.rating, away.rating, true);
  const la = neutralVenue
    ? clamp(BASE_LAMBDA * Math.pow(away.rating / RATING_NORM, 0.9) * Math.pow(home.rating / RATING_NORM, -0.7), 0.05, 6.0)
    : expectedGoals(away.rating, home.rating, false);
  let homeGoals = Math.min(poisson(lh, rng), MAX_GOALS);
  let awayGoals = Math.min(poisson(la, rng), MAX_GOALS);
  let decidedBy: Scoreline['decidedBy'] = 'REGULATION';
  let etHomeGoals: number | undefined;
  let etAwayGoals: number | undefined;
  let penHomeGoals: number | undefined;
  let penAwayGoals: number | undefined;

  if (homeGoals === awayGoals) {
    etHomeGoals = poisson(lh * 0.34, rng);
    etAwayGoals = poisson(la * 0.34, rng);
    homeGoals += etHomeGoals;
    awayGoals += etAwayGoals;
    if (homeGoals !== awayGoals) decidedBy = 'EXTRA_TIME';
  }

  if (homeGoals === awayGoals) {
    // Simple shootout: conversion edge to the higher-rated club.
    const edge = clamp(0.73 + (home.rating - away.rating) / 400, 0.66, 0.8);
    const inverse = clamp(0.73 + (away.rating - home.rating) / 400, 0.66, 0.8);
    let ph = 0;
    let pa = 0;
    for (let kick = 0; kick < 5; kick += 1) {
      if (rng() < edge) ph += 1;
      if (rng() < inverse) pa += 1;
      const remaining = 4 - kick;
      if (ph > pa + remaining + 1 || pa > ph + remaining + 1) break;
    }
    while (ph === pa) {
      if (rng() < edge) ph += 1;
      if (rng() < inverse) pa += 1;
    }
    penHomeGoals = ph;
    penAwayGoals = pa;
    decidedBy = 'PENALTIES';
  }

  return {
    homeGoals,
    awayGoals,
    etHomeGoals,
    etAwayGoals,
    penHomeGoals,
    penAwayGoals,
    decidedBy
  };
}

/** Winner of a decisive scoreline: 'home' | 'away'. */
export function knockoutWinner(s: Scoreline): 'home' | 'away' {
  if (s.penHomeGoals !== undefined && s.penAwayGoals !== undefined) {
    return s.penHomeGoals > s.penAwayGoals ? 'home' : 'away';
  }
  return s.homeGoals > s.awayGoals ? 'home' : 'away';
}
