import { describe, expect, it } from 'vitest';
import {
  buildKnockout,
  knockoutInfo,
  recordKoLeg,
  simulateKoLeg,
  simulateKoRound,
  tieClubs,
  tieWinner,
  type QualifiedClub
} from './swissknockout';

const qualifiers: QualifiedClub[] = Array.from({ length: 8 }, (_, i) => ({
  id: `c${i}`,
  name: `Club ${i + 1}`,
  country: 'X',
  rating: 70 + i,
  rank: i + 1 // deliberately unsorted input order is fine — sorted internally
}));

const shuffled = [...qualifiers].reverse();

describe('buildKnockout', () => {
  it('creates 7 ties with QF pairings 1v8, 4v5, 2v7, 3v6', () => {
    const ko = buildKnockout(1, shuffled);
    expect(ko.ties).toHaveLength(7);
    const qf = ko.ties.filter((t) => t.round === 'QF');
    expect(qf).toHaveLength(4);
    // clubs array is seed order: index 0 = rank 1.
    const pairs = qf.map((t) => {
      const c = tieClubs(ko, t)!;
      return [Math.min(...c), Math.max(...c)];
    });
    expect(pairs).toEqual([
      [0, 7],
      [3, 4],
      [1, 6],
      [2, 5]
    ]);
  });

  it('orients legs: worse seed hosts leg 1, better seed hosts leg 2', () => {
    const ko = buildKnockout(1, qualifiers);
    const qf0 = ko.ties.find((t) => t.id === 'qf0')!;
    // 1v8 → index 0 (rank 1) vs index 7 (rank 8)
    expect(qf0.legs[0].home).toBe(7);
    expect(qf0.legs[0].away).toBe(0);
    expect(qf0.legs[1].home).toBe(0);
    expect(qf0.legs[1].away).toBe(7);
    // SF/F are TBD.
    const sf = ko.ties.find((t) => t.id === 'sf0')!;
    expect(tieClubs(ko, sf)).toBeNull();
  });

  it('rejects non-8 qualifier lists', () => {
    expect(() => buildKnockout(1, qualifiers.slice(0, 7))).toThrow();
  });
});

describe('simulation', () => {
  it('simulates a full bracket to a champion, deterministically', () => {
    const run = () => {
      let ko = buildKnockout(42, qualifiers);
      for (const round of ['QF', 'SF', 'F'] as const) {
        ko = simulateKoRound(ko, round);
      }
      return ko;
    };
    const ko1 = run();
    const ko2 = run();
    expect(ko1).toEqual(ko2);

    const info = knockoutInfo(ko1);
    expect(info.complete).toBe(true);
    expect(info.legsPlayed).toBe(14);
    expect(info.tiesDecided).toBe(7);
    expect(info.champion).not.toBeNull();

    // Winners propagated correctly: final participants are SF winners.
    const f = ko1.ties.find((t) => t.id === 'f')!;
    const clubs = tieClubs(ko1, f)!;
    expect(clubs).toHaveLength(2);
    const winner = tieWinner(ko1, f)!;
    expect(ko1.clubs[winner].name).toBe(info.champion);
  });

  it('decides level aggregates with ET or penalties on leg 2', () => {
    let ko = buildKnockout(7, qualifiers);
    // Force a 1–1 first leg, then a 0–0 second leg → level aggregate.
    ko = recordKoLeg(ko, 'qf0', 0, 1, 1);
    ko = recordKoLeg(ko, 'qf0', 1, 0, 0);
    const decided = ko.ties.find((t) => t.id === 'qf0')!;
    const last = decided.legs[1];
    expect(last.decidedBy).not.toBe('REGULATION');
    expect(last.penHome !== null || last.etHome !== null).toBe(true);
    expect(tieWinner(ko, decided)).not.toBeNull();
    // Winner is one of the two participants.
    const winner = tieWinner(ko, decided)!;
    expect(tieClubs(ko, decided)).toContain(winner);
  });

  it('propagates QF winners into the correct SF slots', () => {
    let ko = buildKnockout(3, qualifiers);
    // Play only qf0 both legs with a decisive result.
    ko = recordKoLeg(ko, 'qf0', 0, 3, 0);
    ko = recordKoLeg(ko, 'qf0', 1, 0, 1);
    const winner = tieWinner(ko, ko.ties.find((t) => t.id === 'qf0')!)!;
    // qf0 (1v8) winner feeds sf0 leg slots.
    const sf0 = ko.ties.find((t) => t.id === 'sf0')!;
    const slots = [sf0.legs[0].home, sf0.legs[0].away];
    expect(slots).toContain(winner);
  });

  it('is a no-op for already-played or TBD legs', () => {
    const ko = buildKnockout(5, qualifiers);
    expect(simulateKoLeg(ko, 'sf0', 0)).toEqual(ko);
    const next = simulateKoLeg(ko, 'qf0', 0);
    expect(next).not.toEqual(ko);
    expect(simulateKoLeg(next, 'qf0', 0)).toEqual(next);
  });
});
