//! Home/away allocation.
//!
//! Pairings are fixed first; orientation is decided per match afterwards.
//! Every club must finish with `ceil(R/2)` home + `floor(R/2)` away (or the
//! reverse for odd R — i.e. homes land in {⌊R/2⌋, ⌈R/2⌉}). The
//! allocator enforces that as a hard quota and softly prefers alternating
//! venues, avoiding three-in-a-row, and keeping home counts near the
//! 50 % pace line so late rounds stay feasible.

use crate::rng::Rng;
use crate::types::{Match, TeamState};

/// Penalty weights for the soft venue cost.
const W_PACE: i64 = 30;
/// Repeating the previous venue breaks the home/away alternation — heavily
/// penalised, like a colour repeat in a chess pairing.
const W_REPEAT: i64 = 500;
/// Third consecutive match at the same venue — practically forbidden.
const W_STREAK: i64 = 2_000;
/// Colour debt: a club that has repeated venues before gets its desired
/// venue preferentially when a clash makes a repeat unavoidable.
const W_DEBT: i64 = 60;
const W_RANDOM: i64 = 4;

/// Orient every match in `matches` (swap `home`/`away` in place).
///
/// Returns `Err` when a match has no feasible orientation for both clubs —
/// in practice unreachable because the pace pressure keeps quotas healthy,
/// but callers may retry with a different pairing seed.
pub fn assign_venues(
    matches: &mut [Match],
    teams: &[TeamState],
    rounds_total: u32,
    rng: &mut Rng,
) -> anyhow::Result<()> {
    // Most constrained matches first: teams with the least quota slack go
    // first so flexible fixtures absorb the leftovers.
    let mut order: Vec<usize> = (0..matches.len()).collect();
    order.sort_by_key(|&mi| {
        let m = &matches[mi];
        slack(&teams[m.home], rounds_total).min(slack(&teams[m.away], rounds_total))
    });

    for &mi in &order {
        let m = &mut matches[mi];
        let (a, b) = (m.home, m.away);
        let cost_a_home = orientation_cost(&teams[a], true, rounds_total)
            + orientation_cost(&teams[b], false, rounds_total);
        let cost_b_home = orientation_cost(&teams[b], true, rounds_total)
            + orientation_cost(&teams[a], false, rounds_total);

        let feasible_a =
            feasible(&teams[a], true, rounds_total) && feasible(&teams[b], false, rounds_total);
        let feasible_b =
            feasible(&teams[b], true, rounds_total) && feasible(&teams[a], false, rounds_total);

        let swap = match (feasible_a, feasible_b) {
            (true, true) => {
                let jitter_a = rng.gen_range(W_RANDOM as u64 * 2) as i64 - W_RANDOM;
                let jitter_b = rng.gen_range(W_RANDOM as u64 * 2) as i64 - W_RANDOM;
                (cost_b_home + jitter_b) < (cost_a_home + jitter_a)
            }
            (true, false) => false,
            (false, true) => true,
            (false, false) => {
                anyhow::bail!("no feasible home/away orientation for {} vs {}", a, b)
            }
        };
        if swap {
            m.home = b;
            m.away = a;
        }
    }
    Ok(())
}

/// Final home-match quota: `ceil(R/2)` (8 for 15 rounds, 5 for 10).
fn home_hi(rounds_total: u32) -> i64 {
    (rounds_total as i64 + 1) / 2
}

/// Minimum final home matches: `floor(R/2)` (7 for 15 rounds, 5 for 10).
fn home_lo(rounds_total: u32) -> i64 {
    rounds_total as i64 / 2
}

/// Remaining home slots a team can still take: final must land in
/// {floor(R/2), ceil(R/2)}.
fn slack(team: &TeamState, rounds_total: u32) -> i64 {
    let h = team.home_matches() as i64;
    let remaining = rounds_total as i64 - team.played as i64;
    // Distance to the nearest infeasible boundary.
    let to_cap = home_hi(rounds_total) - h;
    let to_floor = (home_lo(rounds_total) - (h + remaining)).max(0);
    to_cap.min(to_floor + remaining).min(remaining)
}

/// Hard quota check: can this team take `is_home` this round and still be
/// able to finish within the home-match quota?
fn feasible(team: &TeamState, is_home: bool, rounds_total: u32) -> bool {
    let h = team.home_matches() as i64;
    let remaining_after = rounds_total as i64 - team.played as i64 - 1;
    let homes_after = h + if is_home { 1 } else { 0 };
    // Never exceed the cap; must still be able to reach the floor.
    homes_after <= home_hi(rounds_total) && homes_after + remaining_after >= home_lo(rounds_total)
}

/// Hard venue requirement, if any: `Some(true)` = must play at home for
/// every remaining round, `Some(false)` = must play away, `None` = free.
/// Two teams with the same forced venue can never meet.
pub fn forced_venue(team: &TeamState, rounds_total: u32) -> Option<bool> {
    let h = team.home_matches() as i64;
    let remaining = rounds_total as i64 - team.played as i64;
    if h >= home_hi(rounds_total) {
        Some(false)
    } else if h + remaining <= home_lo(rounds_total) {
        Some(true)
    } else {
        None
    }
}

/// The venue a club would take under strict alternation: the opposite of
/// its last venue. `None` before the first match (round 1 is free).
pub fn desired_venue(team: &TeamState) -> Option<bool> {
    team.venues.last().map(|v| !v)
}

/// Soft cost of `team` playing `is_home` this round (lower is better).
fn orientation_cost(team: &TeamState, is_home: bool, rounds_total: u32) -> i64 {
    let played = team.played as i64;
    let homes = team.home_matches() as i64;
    // Pace: aim for half of played matches at home.
    let expected = (played + 1) as f64 * 0.5;
    let actual = if is_home { homes + 1 } else { homes };
    let pace = ((actual as f64 - expected).abs() * W_PACE as f64) as i64;

    // Venue alternation: repeating the last venue is expensive; a third
    // consecutive match at the same venue is worse still.
    let venues = &team.venues;
    let repeat_penalty = if let Some(&last) = venues.last() {
        if is_home == last {
            if venues.len() >= 2 && venues[venues.len() - 2] == last {
                W_STREAK
            } else {
                W_REPEAT
            }
        } else {
            0
        }
    } else {
        0
    };

    // Colour debt: count past venue repeats; satisfying the desired venue
    // is rewarded for indebted clubs (and vice versa), so unavoidable
    // clashes are absorbed by the team with the cleanest record.
    let mut debt = 0i64;
    for w in venues.windows(2) {
        if w[0] == w[1] {
            debt += 1;
        }
    }
    let colour_debt = match desired_venue(team) {
        Some(d) if d == is_home => -debt * W_DEBT,
        Some(_) => debt * W_DEBT,
        None => 0,
    };
    let _ = rounds_total;
    pace + repeat_penalty + colour_debt
}
