//! Swiss pairing engine.
//!
//! Every possible fixture is an edge in a complete graph over the clubs.
//! Edge costs encode the spec's priorities — point difference dominates,
//! then float history, home/away urgency, opponent-strength difference and
//! a deterministic tie-break. Two hard constraints are tracked separately:
//! no repeated opponents, and no pairing of two clubs forced to the same
//! venue.
//!
//! Feasibility comes from Edmonds' blossom algorithm (maximum cardinality
//! matching) over the strictest allowed graph, relaxing the venue constraint
//! only if no perfect matching exists. Cost quality comes from deterministic
//! 2-opt improvement passes, repeated from several seeded neighbour orders.

use crate::blossom;
use crate::rng::Rng;
use crate::types::{Match, TeamState, Tournament};

/// Point difference dominates every other cost term.
const POINT_W: i64 = 1_000_000;
/// Extra penalty per point of gap beyond 1.0: small adjacent-group floats
/// stay cheap, but leaping across the standings becomes disproportionately
/// costly — FIDE Dutch pairing never does this while a nearer slot exists.
const BIG_GAP_W: i64 = 2_000_000;
/// Crossing a score-group boundary (a float).
const FLOAT_BASE_W: i64 = 20_000;
/// Per previous float of either team involved in a cross-group pair.
const FLOAT_HIST_W: i64 = 8_000;
/// UEFA coefficient difference — keeps pairings competitive.
const STRENGTH_W: i64 = 20;
/// Home/away urgency mismatch — a soft preference only.
const VENUE_W: i64 = 20_000;
/// Both clubs wanting the same venue — a soft preference for complementary
/// desires (chess-style colour balance), below the float penalty so it
/// never overrides score-group pairing.
const DESIRE_W: i64 = 10_000;
/// Deterministic pseudo-random tie-break amplitude.
const TIE_W: i64 = 256;
/// Previous opponent — prohibited unless no valid matching exists.
const REMATCH_W: i64 = 1_000_000_000_000;
/// Same-venue-forced pairing — avoided whenever possible.
const VENUE_CLASH_W: i64 = 300_000;

const RESTARTS: usize = 6;
const MAX_PASSES: usize = 400;

/// Cost/constraint matrices for one pairing attempt.
struct Graph {
    n: usize,
    /// `cost[a][b]` base cost (without constraint penalties).
    cost: Vec<Vec<i64>>,
    /// False when the clubs already played each other.
    no_rematch: Vec<Vec<bool>>,
    /// False when both clubs are forced to the same venue.
    venue_ok: Vec<Vec<bool>>,
}

impl Graph {
    fn build(t: &Tournament, salt: u64) -> Self {
        let n = t.clubs.len();
        let points: Vec<f64> = t.teams.iter().map(|s| s.points).collect();
        let coefficients: Vec<f64> = t.clubs.iter().map(|c| c.coefficient).collect();
        let urgency: Vec<f64> = t
            .teams
            .iter()
            .map(|s| venue_urgency(s, t.rounds_total))
            .collect();
        let desires: Vec<Option<bool>> = t.teams.iter().map(crate::venue::desired_venue).collect();
        let mut cost = vec![vec![i64::MAX; n]; n];
        let mut no_rematch = vec![vec![false; n]; n];
        let mut venue_ok = vec![vec![false; n]; n];
        for i in 0..n {
            for j in 0..n {
                if i == j {
                    continue;
                }
                let (a, b) = (i.min(j), i.max(j));
                let pd = (points[a] - points[b]).abs();
                let mut c = (pd * POINT_W as f64) as i64;
                if pd > 1.0 {
                    c += ((pd - 1.0) * BIG_GAP_W as f64) as i64;
                }
                if pd > 0.0 {
                    let hist = t.teams[a].floats as i64 + t.teams[b].floats as i64;
                    c += FLOAT_BASE_W + hist * FLOAT_HIST_W;
                }
                let cd = (coefficients[a] - coefficients[b]).abs();
                c += (cd * STRENGTH_W as f64) as i64;
                // Venue compatibility: pair teams with complementary home/away
                // needs (urgency sums near zero) so orientation stays feasible.
                c += ((urgency[a] + urgency[b]).abs() * VENUE_W as f64) as i64;
                // Colour balance: two clubs wanting the same venue cannot both
                // alternate — prefer pairings whose desires complement.
                if let (Some(x), Some(y)) = (desires[a], desires[b]) {
                    if x == y {
                        c += DESIRE_W;
                    }
                }
                let tie = ((a as u64)
                    .wrapping_mul(0x9E37_79B9_7F4A_7C15)
                    .wrapping_add(b as u64)
                    .wrapping_add(salt)
                    % TIE_W as u64) as i64;
                cost[i][j] = c + tie;
                no_rematch[i][j] = !t.teams[a].opponents.contains(&b);
                let fa = crate::venue::forced_venue(&t.teams[a], t.rounds_total);
                let fb = crate::venue::forced_venue(&t.teams[b], t.rounds_total);
                venue_ok[i][j] = !matches!((fa, fb), (Some(x), Some(y)) if x == y);
            }
        }
        Self {
            n,
            cost,
            no_rematch,
            venue_ok,
        }
    }

    /// Effective edge cost including constraint penalties.
    fn edge_cost(&self, a: usize, b: usize) -> i64 {
        let mut c = self.cost[a][b];
        if !self.no_rematch[a][b] {
            c = c.saturating_add(REMATCH_W);
        }
        if !self.venue_ok[a][b] {
            c = c.saturating_add(VENUE_CLASH_W);
        }
        c
    }

    /// Edges that may be used in the current relaxation phase.
    fn allowed_matrix(&self, allow_venue_clash: bool) -> Vec<Vec<bool>> {
        (0..self.n)
            .map(|i| {
                (0..self.n)
                    .map(|j| self.no_rematch[i][j] && (allow_venue_clash || self.venue_ok[i][j]))
                    .collect()
            })
            .collect()
    }
}

fn is_perfect(partner: &[Option<usize>]) -> bool {
    partner.iter().all(Option::is_some)
}

/// Find the cheapest perfect matching: blossom for feasibility, then 2-opt.
fn solve_matching(t: &Tournament, salt: u64) -> Vec<Option<usize>> {
    let n = t.clubs.len();
    let mut best: Option<(Vec<Option<usize>>, i64)> = None;

    for restart in 0..RESTARTS {
        let s = salt.wrapping_add((restart as u64).wrapping_mul(0xD1B5_4A32_D192_ED03));
        let g = Graph::build(t, s);

        // Phase 1: strict graph — no rematches, no venue clashes.
        let strict = g.allowed_matrix(false);
        let mut partner = blossom::perfect_matching(n, &strict, s);
        let mut swap_ok = strict;

        // Phase 2 (fallback): relax venue clashes if strict has no perfect
        // matching; relax rematches only as an absolute last resort.
        if !is_perfect(&partner) {
            let relaxed = g.allowed_matrix(true);
            let p2 = blossom::perfect_matching(n, &relaxed, s ^ 0xA5A5_A5A5_A5A5_A5A5);
            if is_perfect(&p2) {
                partner = p2;
                swap_ok = relaxed;
            }
        }
        if !is_perfect(&partner) {
            // Last resort: complete graph (rematches possible — should never
            // happen since each club has ≤15 forbidden partners of 31).
            let all: Vec<Vec<bool>> = (0..n).map(|i| (0..n).map(|j| i != j).collect()).collect();
            partner = blossom::perfect_matching(n, &all, s ^ 0x5A5A_5A5A_5A5A_5A5A);
            swap_ok = all;
        }

        improve(&mut partner, &g, &swap_ok);

        let cost = matching_cost(&partner, &g);
        if best.as_ref().is_none_or(|(_, c)| cost < *c) {
            best = Some((partner, cost));
        }
    }

    best.expect("matching always exists on a complete graph").0
}

fn matching_cost(partner: &[Option<usize>], g: &Graph) -> i64 {
    let mut cost = 0i64;
    for (i, &p) in partner.iter().enumerate() {
        if let Some(j) = p {
            if i < j {
                cost += g.edge_cost(i, j);
            }
        }
    }
    cost
}

/// 2-opt: swap partners between two matches when it lowers total cost.
/// Swaps may only use edges permitted by `swap_ok`.
fn improve(partner: &mut [Option<usize>], g: &Graph, swap_ok: &[Vec<bool>]) {
    for _ in 0..MAX_PASSES {
        let mut improved = false;
        let pairs: Vec<(usize, usize)> = partner
            .iter()
            .enumerate()
            .filter_map(|(i, &p)| p.filter(|&j| i < j).map(|j| (i, j)))
            .collect();
        'pass: for x in 0..pairs.len() {
            for y in (x + 1)..pairs.len() {
                let (a, b) = pairs[x];
                let (c, d) = pairs[y];
                let cur = g.edge_cost(a, b) + g.edge_cost(c, d);
                // Option 1: (a,c)+(b,d)
                if swap_ok[a][c] && swap_ok[b][d] {
                    let new = g.edge_cost(a, c) + g.edge_cost(b, d);
                    if new < cur {
                        set_pair(partner, a, c);
                        set_pair(partner, b, d);
                        improved = true;
                        break 'pass;
                    }
                }
                // Option 2: (a,d)+(b,c)
                if swap_ok[a][d] && swap_ok[b][c] {
                    let new = g.edge_cost(a, d) + g.edge_cost(b, c);
                    if new < cur {
                        set_pair(partner, a, d);
                        set_pair(partner, b, c);
                        improved = true;
                        break 'pass;
                    }
                }
            }
        }
        if !improved {
            return;
        }
    }
}

fn set_pair(partner: &mut [Option<usize>], a: usize, b: usize) {
    partner[a] = Some(b);
    partner[b] = Some(a);
}

/// Home/away urgency in `[-1, 1]`: positive means the team needs home
/// matches, negative means it needs away matches. Saturates at ±1 when the
/// quota forces every remaining match to one venue.
fn venue_urgency(team: &TeamState, rounds_total: u32) -> f64 {
    let h = team.home_matches() as i64;
    let remaining = (rounds_total as i64 - team.played as i64).max(1);
    let hi = (rounds_total as i64 + 1) / 2;
    let lo = rounds_total as i64 / 2;
    if h >= hi {
        return -1.0;
    }
    if h + remaining <= lo {
        return 1.0;
    }
    ((rounds_total as f64 / 2.0 - h as f64) / remaining as f64).clamp(-1.0, 1.0)
}

/// Round-1 draw: seed *i* (by UEFA coefficient) meets seed *i + n/2*.
pub fn seeded_pairs(t: &Tournament) -> Vec<(usize, usize)> {
    let n = t.clubs.len();
    let mut order: Vec<usize> = (0..n).collect();
    order.sort_by(|&a, &b| {
        t.clubs[b]
            .coefficient
            .partial_cmp(&t.clubs[a].coefficient)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| t.clubs[a].id.cmp(&t.clubs[b].id))
    });
    let half = n / 2;
    (0..half)
        .map(|i| {
            let (x, y) = (order[i], order[i + half]);
            (x.min(y), x.max(y))
        })
        .collect()
}

/// Generate the unordered club-index pairs for a round.
/// Round 1 uses the coefficient draw; later rounds use the Swiss engine.
pub fn pair_round(t: &Tournament) -> Vec<(usize, usize)> {
    if t.rounds.is_empty() {
        return seeded_pairs(t);
    }
    let partner = solve_matching(t, t.rng_state);
    partner
        .iter()
        .enumerate()
        .filter_map(|(i, &p)| p.filter(|&j| i < j).map(|j| (i, j)))
        .collect()
}

/// Build `Match` records for a round: pairs + score-group flags, then
/// home/away orientation via `crate::venue`.
pub fn build_round_matches(t: &Tournament, pairs: &[(usize, usize)]) -> anyhow::Result<Vec<Match>> {
    let points: Vec<f64> = t.teams.iter().map(|s| s.points).collect();
    let mut matches: Vec<Match> = pairs
        .iter()
        .map(|&(a, b)| Match {
            home: a,
            away: b,
            home_goals: None,
            away_goals: None,
            same_group: (points[a] - points[b]).abs() < f64::EPSILON,
            floated: (points[a] - points[b]).abs() >= 0.5,
        })
        .collect();
    crate::venue::assign_venues(
        &mut matches,
        &t.teams,
        t.rounds_total,
        &mut Rng::new(t.rng_state),
    )?;
    Ok(matches)
}
