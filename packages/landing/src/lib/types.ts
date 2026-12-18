// TypeScript mirrors of the champions-core serde types (JSON wire format).

export interface Club {
  id: string;
  name: string;
  country: string;
  coefficient: number;
  attack: number;
  defence: number;
}

export interface TeamState {
  points: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  opponents: number[];
  venues: boolean[];
  floats: number;
}

export interface Match {
  home: number;
  away: number;
  home_goals: number | null;
  away_goals: number | null;
  same_group: boolean;
  floated: boolean;
}

export interface Round {
  number: number;
  matches: Match[];
}

export interface Tournament {
  name: string;
  seed: number;
  clubs: Club[];
  teams: TeamState[];
  rounds: Round[];
  rounds_total: number;
  rng_state: number;
}

export interface Standing {
  rank: number;
  club: number;
  name: string;
  country: string;
  coefficient: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  buchholz: number;
  modified_buchholz: number;
  home_matches: number;
  away_matches: number;
}

export interface MatchHighlight {
  round: number;
  home: string;
  away: string;
  home_goals: number;
  away_goals: number;
}

export interface TeamStatLine {
  club: number;
  name: string;
  value: number;
}

export interface TournamentStats {
  matches_played: number;
  matches_total: number;
  goals_scored: number;
  goals_per_match: number;
  wins: number;
  draws: number;
  losses: number;
  highest_scoring: MatchHighlight | null;
  biggest_victory: MatchHighlight | null;
  most_goals_club: TeamStatLine | null;
  best_attack: TeamStatLine | null;
  best_defence: TeamStatLine | null;
  highest_buchholz: TeamStatLine | null;
  biggest_upset: MatchHighlight | null;
  upset_point_gap: number;
  most_consecutive_wins: TeamStatLine | null;
  most_consecutive_unbeaten: TeamStatLine | null;
  best_home: TeamStatLine | null;
  best_away: TeamStatLine | null;
  points_distribution: [number, number][];
}

export interface TournamentInfo {
  name: string;
  seed: number;
  clubs: number;
  rounds_played: number;
  rounds_total: number;
  complete: boolean;
  leader: { name: string; points: number; rank: number } | null;
  champion: string | null;
}

// ---- Cup (64-club single elimination) ---------------------------------------

export type DecidedBy = 'regulation' | 'extra_time' | 'penalties';

export interface CupMatch {
  home: number | null;
  away: number | null;
  /** 1 = first leg, 2 = second leg, 0 = single-match final. */
  leg: number;
  home_goals: number | null;
  away_goals: number | null;
  et_home: number | null;
  et_away: number | null;
  pen_home: number | null;
  pen_away: number | null;
  decided_by: DecidedBy | null;
  neutral: boolean;
}

export interface CupRound {
  number: number;
  name: string;
  matches: CupMatch[];
}

export interface Cup {
  clubs: Club[];
  seed: number;
  rounds: CupRound[];
}

export interface CupInfo {
  seed: number;
  rounds_total: number;
  matches_played: number;
  matches_total: number;
  current_round: number | null;
  complete: boolean;
  champion: string | null;
}
