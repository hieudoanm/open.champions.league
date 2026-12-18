//! Standings and tiebreakers.
//!
//! Primary score is Swiss points only (1 / 0.5 / 0). Buchholz-family scores
//! are tiebreakers — they never add to the points total.
//!
//! Final ranking order (spec §7):
//!   1. tournament points
//!   2. Buchholz
//!   3. modified Buchholz (drop highest + lowest opponent score)
//!   4. goal difference
//!   5. goals scored
//!   6. wins
//!   7. UEFA coefficient
//!   8. club id (deterministic stand-in for drawing of lots)

use crate::types::Tournament;
use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
pub struct Standing {
    pub rank: usize,
    pub club: usize,
    pub name: String,
    pub country: String,
    pub coefficient: f64,
    pub played: u16,
    pub wins: u16,
    pub draws: u16,
    pub losses: u16,
    pub gf: u16,
    pub ga: u16,
    pub gd: i32,
    pub points: f64,
    pub buchholz: f64,
    pub modified_buchholz: f64,
    pub home_matches: u16,
    pub away_matches: u16,
}

/// Sum of opponents' current tournament points.
fn buchholz(t: &Tournament, club: usize) -> f64 {
    t.teams[club]
        .opponents
        .iter()
        .map(|&opp| t.teams[opp].points)
        .sum()
}

/// Buchholz minus the highest and lowest opponent scores.
fn modified_buchholz(t: &Tournament, club: usize) -> f64 {
    let mut scores: Vec<f64> = t.teams[club]
        .opponents
        .iter()
        .map(|&opp| t.teams[opp].points)
        .collect();
    if scores.len() >= 3 {
        scores.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
        scores.remove(0);
        scores.pop();
    }
    scores.iter().sum()
}

/// Ordered standings for the whole tournament.
pub fn compute_standings(t: &Tournament) -> Vec<Standing> {
    let mut rows: Vec<Standing> = (0..t.clubs.len())
        .map(|i| {
            let s = &t.teams[i];
            Standing {
                rank: 0,
                club: i,
                name: t.clubs[i].name.clone(),
                country: t.clubs[i].country.clone(),
                coefficient: t.clubs[i].coefficient,
                played: s.played,
                wins: s.wins,
                draws: s.draws,
                losses: s.losses,
                gf: s.gf,
                ga: s.ga,
                gd: s.goal_difference(),
                points: s.points,
                buchholz: buchholz(t, i),
                modified_buchholz: modified_buchholz(t, i),
                home_matches: s.home_matches(),
                away_matches: s.away_matches(),
            }
        })
        .collect();

    rows.sort_by(|a, b| {
        b.points
            .partial_cmp(&a.points)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| {
                b.buchholz
                    .partial_cmp(&a.buchholz)
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
            .then_with(|| {
                b.modified_buchholz
                    .partial_cmp(&a.modified_buchholz)
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
            .then_with(|| b.gd.cmp(&a.gd))
            .then_with(|| b.gf.cmp(&a.gf))
            .then_with(|| b.wins.cmp(&a.wins))
            .then_with(|| {
                b.coefficient
                    .partial_cmp(&a.coefficient)
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
            .then_with(|| a.name.cmp(&b.name))
    });
    for (idx, row) in rows.iter_mut().enumerate() {
        row.rank = idx + 1;
    }
    rows
}
