//! Tournament statistics dashboard (spec §11).

use crate::standings::compute_standings;
use crate::types::{MatchResult, Tournament};
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct TeamStatLine {
    pub club: usize,
    pub name: String,
    pub value: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct MatchHighlight {
    pub round: u32,
    pub home: String,
    pub away: String,
    pub home_goals: u16,
    pub away_goals: u16,
}

#[derive(Debug, Clone, Serialize)]
pub struct TournamentStats {
    pub matches_played: usize,
    pub matches_total: usize,
    pub goals_scored: u32,
    pub goals_per_match: f64,
    pub wins: usize,
    pub draws: usize,
    pub losses: usize,
    pub highest_scoring: Option<MatchHighlight>,
    pub biggest_victory: Option<MatchHighlight>,
    /// Club with the most goals scored in the tournament.
    pub most_goals_club: Option<TeamStatLine>,
    pub best_attack: Option<TeamStatLine>,
    pub best_defence: Option<TeamStatLine>,
    pub highest_buchholz: Option<TeamStatLine>,
    /// Win where the winner entered the match with fewer points — the
    /// largest such point deficit.
    pub biggest_upset: Option<MatchHighlight>,
    pub upset_point_gap: f64,
    pub most_consecutive_wins: Option<TeamStatLine>,
    pub most_consecutive_unbeaten: Option<TeamStatLine>,
    pub best_home: Option<TeamStatLine>,
    pub best_away: Option<TeamStatLine>,
    /// Points histogram: index = points*2 rounded (0.0 → 0, 0.5 → 1, …).
    pub points_distribution: Vec<(f64, usize)>,
}

pub fn compute_stats(t: &Tournament) -> TournamentStats {
    let mut played = 0usize;
    let mut goals = 0u32;
    let mut wins = 0usize;
    let mut draws = 0usize;
    let mut losses = 0usize;
    let mut highest: Option<(u32, MatchHighlight)> = None;
    let mut biggest: Option<(u16, MatchHighlight)> = None;

    // Pre-match points per club, replayed round by round for upsets.
    let mut sim_points = vec![0.0f64; t.clubs.len()];
    let mut biggest_upset: Option<(f64, MatchHighlight)> = None;

    for round in &t.rounds {
        // Snapshot points before this round for upset detection.
        let before = sim_points.clone();
        for m in &round.matches {
            let (Some(hg), Some(ag)) = (m.home_goals, m.away_goals) else {
                continue;
            };
            played += 1;
            goals += hg as u32 + ag as u32;
            let total = hg as u32 + ag as u32;
            let hl = highlight(t, round.number, m, hg, ag);
            if highest.as_ref().is_none_or(|(g, _)| total > *g) {
                highest = Some((total, hl.clone()));
            }
            let margin = hg.abs_diff(ag);
            if biggest.as_ref().is_none_or(|(g, _)| margin > *g) {
                biggest = Some((margin, hl.clone()));
            }
            match MatchResult::from_scoreline(hg, ag, true) {
                MatchResult::HomeWin => {
                    wins += 1;
                    sim_points[m.home] += 1.0;
                    sim_points[m.away] += 0.0;
                }
                MatchResult::Draw => {
                    draws += 1;
                    sim_points[m.home] += 0.5;
                    sim_points[m.away] += 0.5;
                }
                MatchResult::AwayWin => {
                    losses += 1;
                    sim_points[m.away] += 1.0;
                    sim_points[m.home] += 0.0;
                }
            }
            // Upset: winner had fewer points than loser before the match.
            let (winner, loser) = if hg > ag {
                (m.home, m.away)
            } else if ag > hg {
                (m.away, m.home)
            } else {
                (usize::MAX, usize::MAX)
            };
            if winner != usize::MAX {
                let gap = before[loser] - before[winner];
                if gap > 0.0 && biggest_upset.as_ref().is_none_or(|(g, _)| gap > *g) {
                    biggest_upset = Some((gap, hl));
                }
            }
        }
    }

    // Per-club aggregates.
    let standings = compute_standings(t);
    // Home/away points per club, accumulated in one pass over the fixtures.
    let mut hp = vec![0.0f64; t.clubs.len()];
    let mut ap = vec![0.0f64; t.clubs.len()];
    for round in &t.rounds {
        for m in &round.matches {
            let (Some(hg), Some(ag)) = (m.home_goals, m.away_goals) else {
                continue;
            };
            let res = MatchResult::from_scoreline(hg, ag, true);
            hp[m.home] += res.points_for(true);
            ap[m.home] += res.points_for(false);
            hp[m.away] += res.points_for(false);
            ap[m.away] += res.points_for(true);
        }
    }
    let mut most_goals: Option<TeamStatLine> = None;
    let mut best_attack: Option<TeamStatLine> = None;
    let mut best_defence: Option<TeamStatLine> = None;
    let mut highest_buchholz: Option<TeamStatLine> = None;
    let mut best_home: Option<TeamStatLine> = None;
    let mut best_away: Option<TeamStatLine> = None;
    let mut streak_wins: Vec<(usize, u16)> = vec![(0, 0); t.clubs.len()];
    let mut streak_unbeaten: Vec<(usize, u16)> = vec![(0, 0); t.clubs.len()];

    for s in &standings {
        let idx = s.club;
        let line = |value: f64| TeamStatLine {
            club: idx,
            name: s.name.clone(),
            value,
        };
        if most_goals.as_ref().is_none_or(|l| s.gf > l.value as u16) {
            most_goals = Some(line(s.gf as f64));
        }
        if s.played > 0 {
            let att = s.gf as f64 / s.played as f64;
            let def = s.ga as f64 / s.played as f64;
            if best_attack.as_ref().is_none_or(|l| att > l.value) {
                best_attack = Some(line(att));
            }
            if best_defence.as_ref().is_none_or(|l| def < l.value) {
                best_defence = Some(line(def));
            }
            if s.home_matches > 0 {
                let hpp = hp[idx] / s.home_matches as f64;
                if best_home.as_ref().is_none_or(|l| hpp > l.value) {
                    best_home = Some(line(hpp));
                }
            }
            if s.away_matches > 0 {
                let app = ap[idx] / s.away_matches as f64;
                if best_away.as_ref().is_none_or(|l| app > l.value) {
                    best_away = Some(line(app));
                }
            }
        }
        if highest_buchholz
            .as_ref()
            .is_none_or(|l| s.buchholz > l.value)
        {
            highest_buchholz = Some(line(s.buchholz));
        }
    }

    // Streaks: walk each club's matches in round order.
    let mut results: Vec<Vec<Option<bool>>> = vec![Vec::new(); t.clubs.len()]; // true = win
    let mut unb: Vec<Vec<Option<bool>>> = vec![Vec::new(); t.clubs.len()]; // true = not loss
    for round in &t.rounds {
        for m in &round.matches {
            let (Some(hg), Some(ag)) = (m.home_goals, m.away_goals) else {
                continue;
            };
            let home_win = hg > ag;
            let draw = hg == ag;
            results[m.home].push(Some(home_win || draw));
            results[m.away].push(Some(!home_win && !draw));
            unb[m.home].push(Some(home_win || draw));
            unb[m.away].push(Some(!home_win));
        }
    }
    for (i, seq) in results.iter().enumerate() {
        streak_wins[i].0 = i;
        streak_wins[i].1 = max_streak(seq, true);
        streak_unbeaten[i].0 = i;
        streak_unbeaten[i].1 = max_streak(&unb[i], true);
    }
    streak_wins.sort_by_key(|&(_, s)| std::cmp::Reverse(s));
    streak_unbeaten.sort_by_key(|&(_, s)| std::cmp::Reverse(s));
    let to_line = |(club, s): (usize, u16)| TeamStatLine {
        club,
        name: t.clubs[club].name.clone(),
        value: s as f64,
    };
    let most_consecutive_wins = (streak_wins[0].1 > 0).then(|| to_line(streak_wins[0]));
    let most_consecutive_unbeaten = (streak_unbeaten[0].1 > 0).then(|| to_line(streak_unbeaten[0]));

    // Points distribution.
    let mut dist: Vec<(f64, usize)> = Vec::new();
    for s in &standings {
        let pts = (s.points * 2.0).round() as usize;
        if let Some(entry) = dist
            .iter_mut()
            .find(|(p, _)| (*p * 2.0).round() as usize == pts)
        {
            entry.1 += 1;
        } else {
            dist.push((s.points, 1));
        }
    }
    dist.sort_by(|a, b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal));

    TournamentStats {
        matches_played: played,
        matches_total: t.rounds_total as usize * t.clubs.len() / 2,
        goals_scored: goals,
        goals_per_match: if played > 0 {
            goals as f64 / played as f64
        } else {
            0.0
        },
        wins,
        draws,
        losses,
        highest_scoring: highest.map(|(_, h)| h),
        biggest_victory: biggest.map(|(_, h)| h),
        most_goals_club: most_goals,
        best_attack,
        best_defence,
        highest_buchholz,
        biggest_upset: biggest_upset.as_ref().map(|(_, h)| h.clone()),
        upset_point_gap: biggest_upset.as_ref().map(|(g, _)| *g).unwrap_or(0.0),
        most_consecutive_wins,
        most_consecutive_unbeaten,
        best_home,
        best_away,
        points_distribution: dist,
    }
}

fn highlight(
    t: &Tournament,
    round: u32,
    m: &crate::types::Match,
    hg: u16,
    ag: u16,
) -> MatchHighlight {
    MatchHighlight {
        round,
        home: t.clubs[m.home].name.clone(),
        away: t.clubs[m.away].name.clone(),
        home_goals: hg,
        away_goals: ag,
    }
}

fn max_streak(seq: &[Option<bool>], want: bool) -> u16 {
    let mut best = 0u16;
    let mut cur = 0u16;
    for v in seq {
        if *v == Some(want) {
            cur += 1;
            best = best.max(cur);
        } else {
            cur = 0;
        }
    }
    best
}
