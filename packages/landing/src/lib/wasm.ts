'use client';

// Thin typed wrapper over the @champions/wasm wasm-bindgen module. All
// functions take/return JSON strings — the UI owns state as a serialized
// `Tournament` string kept in React state and persisted to localStorage.

import type {
  Club,
  Cup,
  CupInfo,
  Round,
  Standing,
  Tournament,
  TournamentInfo,
  TournamentStats
} from './types';

type WasmModule = typeof import('@champions/wasm');

let wasmPromise: Promise<WasmModule> | null = null;

export async function getWasm(): Promise<WasmModule> {
  if (!wasmPromise) {
    wasmPromise = (async () => {
      const mod = await import('@champions/wasm');
      await mod.default();
      return mod;
    })();
  }
  return wasmPromise;
}

// ---- JSON helpers -----------------------------------------------------------

function parse<T>(json: string): T {
  return JSON.parse(json) as T;
}

async function call<T>(
  fn: (m: WasmModule) => string,
  fallback?: T
): Promise<T> {
  const mod = await getWasm();
  const out = fn(mod);
  return out ? parse<T>(out) : (fallback as T);
}

// ---- API --------------------------------------------------------------------

export const wasm = {
  defaultClubs: () => call<Club[]>((m) => m.default_clubs_json(), []),
  parseClubsCsv: (csv: string) =>
    call<Club[]>((m) => m.parse_clubs_csv_json(csv), []),
  newDefaultTournament: (seed: number, random: boolean) =>
    call<Tournament>((m) => m.new_default_tournament(BigInt(seed), random)),
  newTournament: (
    clubsJson: string,
    seed: number,
    random: boolean,
    rounds = 15
  ) =>
    call<Tournament>((m) =>
      m.new_tournament(clubsJson, BigInt(seed), random, rounds)
    ),
  generateRound: (state: string) =>
    call<Tournament>((m) => m.generate_round(state)),
  simulateRound: (state: string) =>
    call<Tournament>((m) => m.simulate_round(state)),
  simulateMatch: (state: string, round: number, m: number) =>
    call<Tournament>((s) => s.simulate_match(state, round, m)),
  recordResult: (
    state: string,
    round: number,
    m: number,
    h: number,
    a: number
  ) => call<Tournament>((s) => s.record_result(state, round, m, h, a)),
  standings: (state: string) => call<Standing[]>((m) => m.standings(state), []),
  stats: (state: string) => call<TournamentStats>((m) => m.stats(state)),
  info: (state: string) => call<TournamentInfo>((m) => m.info(state)),
  exportState: (state: string) =>
    call<string>((m) => m.export_state(state), state)
};

// ---- Cup (64-club single elimination) ---------------------------------------

export const cupWasm = {
  newCup: (clubsJson: string, seed: number) =>
    call<Cup>((m) => m.new_cup(clubsJson, BigInt(seed))),
  simulateMatch: (state: string, round: number, m: number) =>
    call<Cup>((s) => s.cup_simulate_match(state, round, m)),
  simulateRound: (state: string, round: number) =>
    call<Cup>((s) => s.cup_simulate_round(state, round)),
  recordResult: (
    state: string,
    round: number,
    m: number,
    h: number,
    a: number
  ) => call<Cup>((s) => s.cup_record_result(state, round, m, h, a)),
  info: (state: string) => call<CupInfo>((m) => m.cup_info(state))
};

// ---- derived helpers --------------------------------------------------------

export function currentRound(t: Tournament): Round | null {
  return t.rounds[t.rounds.length - 1] ?? null;
}

export function currentRoundIndex(t: Tournament): number {
  return t.rounds.length; // 1-based count of generated rounds
}

export function playedCount(round: Round): number {
  return round.matches.filter((m) => m.home_goals !== null).length;
}

export function roundComplete(round: Round): boolean {
  return playedCount(round) === round.matches.length;
}

export function ptsLabel(p: number): string {
  return p.toFixed(1);
}
