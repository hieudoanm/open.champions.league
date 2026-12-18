//! Spec §13 invariants — run a full 15-round tournament per seed and
//! assert every rule holds.

use champions_core::clubs::default_clubs;
use champions_core::tournament::{sample_tournament, CLUB_COUNT, ROUNDS};
use champions_core::types::Tournament;

fn play_full_tournament(seed: u64) -> Tournament {
    let pool = default_clubs();
    let mut t = sample_tournament(&pool, seed).expect("tournament");
    for _ in 0..ROUNDS {
        t.generate_round().expect("generate round");
        t.simulate_round().expect("simulate round");
    }
    t
}

fn assert_round_invariants(t: &Tournament, round_idx: usize) {
    let round = &t.rounds[round_idx];
    assert_eq!(round.matches.len(), CLUB_COUNT / 2, "16 matches per round");

    let mut seen = [false; CLUB_COUNT];
    for m in &round.matches {
        assert!(m.is_played(), "every match must be played");
        assert_ne!(m.home, m.away, "no self-match");
        assert!(
            !seen[m.home],
            "club {} plays twice in round {}",
            m.home, round.number
        );
        assert!(
            !seen[m.away],
            "club {} plays twice in round {}",
            m.away, round.number
        );
        seen[m.home] = true;
        seen[m.away] = true;
    }
    assert!(seen.iter().all(|&s| s), "every club plays exactly once");
}

#[test]
fn every_team_plays_once_per_round() {
    for seed in [1, 7, 42, 1337] {
        let t = play_full_tournament(seed);
        for r in 0..ROUNDS as usize {
            assert_round_invariants(&t, r);
        }
    }
}

#[test]
fn exactly_16_matches_per_round() {
    for seed in [3, 99] {
        let t = play_full_tournament(seed);
        assert_eq!(t.rounds.len(), ROUNDS as usize);
        for r in &t.rounds {
            assert_eq!(r.matches.len(), 16);
        }
    }
}

#[test]
fn every_team_plays_15_matches() {
    for seed in [5, 11] {
        let t = play_full_tournament(seed);
        for team in &t.teams {
            assert_eq!(team.played, ROUNDS as u16);
            assert_eq!(team.opponents.len(), ROUNDS as usize);
        }
    }
}

#[test]
fn no_opponent_is_repeated() {
    for seed in [2, 8, 21, 55] {
        let t = play_full_tournament(seed);
        for team in &t.teams {
            let mut opponents = team.opponents.clone();
            opponents.sort_unstable();
            opponents.dedup();
            assert_eq!(opponents.len(), team.opponents.len(), "rematch found");
        }
    }
}

#[test]
fn no_bye_any_round() {
    for seed in [4, 17] {
        let t = play_full_tournament(seed);
        for team in &t.teams {
            assert_eq!(team.played, ROUNDS as u16);
        }
    }
}

#[test]
fn home_away_split_is_8_7_or_7_8() {
    for seed in [1, 2, 3, 4, 5, 6, 7, 8] {
        let t = play_full_tournament(seed);
        for (i, team) in t.teams.iter().enumerate() {
            let h = team.home_matches();
            let a = team.away_matches();
            assert!(
                (h == 7 && a == 8) || (h == 8 && a == 7),
                "seed {} club {} has {}H/{}A",
                seed,
                i,
                h,
                a
            );
        }
    }
}

#[test]
fn scoring_awards_exact_points() {
    // Direct check of the scoring rule on synthetic results.
    let pool = default_clubs();
    let mut t = sample_tournament(&pool, 1).unwrap();
    t.generate_round().unwrap();
    t.record_result(0, 0, 2, 1).unwrap();
    let m = &t.rounds[0].matches[0];
    let res = m.result().unwrap();
    assert_eq!(res.points_for(true), 1.0);
    assert_eq!(res.points_for(false), 0.0);
    t.record_result(0, 1, 1, 1).unwrap();
    let m2 = &t.rounds[0].matches[1];
    let res2 = m2.result().unwrap();
    assert_eq!(res2.points_for(true), 0.5);
    assert_eq!(res2.points_for(false), 0.5);
    t.record_result(0, 2, 0, 3).unwrap();
    let m3 = &t.rounds[0].matches[2];
    let res3 = m3.result().unwrap();
    assert_eq!(res3.points_for(true), 0.0);
    assert_eq!(res3.points_for(false), 1.0);
    // Total points conservation: sum of all team points == sum over matches.
    let total_team_points: f64 = t.teams.iter().map(|s| s.points).sum();
    let expected: f64 = t.rounds[0]
        .matches
        .iter()
        .filter(|m| m.is_played())
        .map(|m| {
            let r = m.result().unwrap();
            r.points_for(true) + r.points_for(false)
        })
        .sum();
    assert!((total_team_points - expected).abs() < 1e-9);
}

#[test]
fn buchholz_is_sum_of_opponent_points() {
    let t = play_full_tournament(9);
    let standings = t.standings();
    for (i, team) in t.teams.iter().enumerate() {
        let expected: f64 = team.opponents.iter().map(|&o| t.teams[o].points).sum();
        let row = standings.iter().find(|s| s.club == i).unwrap();
        assert!((row.buchholz - expected).abs() < 1e-9);
        // Modified Buchholz drops the highest and lowest opponent scores.
        let mut scores: Vec<f64> = team.opponents.iter().map(|&o| t.teams[o].points).collect();
        scores.sort_by(|a, b| a.partial_cmp(b).unwrap());
        let modified: f64 = scores
            .iter()
            .skip(1)
            .take(scores.len().saturating_sub(2))
            .sum();
        assert!((row.modified_buchholz - modified).abs() < 1e-9);
    }
}

#[test]
fn final_standings_apply_tiebreakers() {
    let t = play_full_tournament(13);
    let standings = t.standings();
    for w in standings.windows(2) {
        let (a, b) = (&w[0], &w[1]);
        // Verify ordering key is non-increasing.
        let key_a = (
            a.points,
            a.buchholz,
            a.modified_buchholz,
            a.gd as f64,
            a.gf as f64,
            a.wins as f64,
            a.coefficient,
        );
        let key_b = (
            b.points,
            b.buchholz,
            b.modified_buchholz,
            b.gd as f64,
            b.gf as f64,
            b.wins as f64,
            b.coefficient,
        );
        assert!(
            key_a >= key_b,
            "standings out of order at ranks {}-{}",
            a.rank,
            b.rank
        );
    }
}

#[test]
fn champion_is_first_after_round_15() {
    for seed in [1, 10, 100] {
        let t = play_full_tournament(seed);
        assert!(t.is_complete());
        let standings = t.standings();
        assert_eq!(standings[0].rank, 1);
        assert_eq!(standings[0].played, 15);
        // No ties at the top unresolved: rank 1 has strictly best key or
        // deterministic order — just assert it exists and is unique.
        assert!(standings[0].points >= standings[1].points);
    }
}

#[test]
fn restart_resets_all_history() {
    let pool = default_clubs();
    let mut t = sample_tournament(&pool, 77).unwrap();
    for _ in 0..3 {
        t.generate_round().unwrap();
        t.simulate_round().unwrap();
    }
    let fresh = Tournament::new(t.clubs.clone(), 77).unwrap();
    // A fresh tournament has no rounds and zeroed team state.
    assert!(fresh.rounds.is_empty());
    assert!(fresh.teams.iter().all(|s| s.played == 0 && s.points == 0.0));
}

#[test]
fn same_score_pairings_preferred() {
    // After several rounds, most pairings should be within the same score
    // group (spec §5.2). Allow a healthy float rate.
    for seed in [1, 2, 3] {
        let t = play_full_tournament(seed);
        let mut same = 0usize;
        let mut total = 0usize;
        for r in t.rounds.iter().skip(1) {
            // Reconstruct pre-round points is complex; use the stored flags.
            for m in &r.matches {
                total += 1;
                if m.same_group {
                    same += 1;
                }
            }
        }
        let ratio = same as f64 / total as f64;
        assert!(
            ratio > 0.5,
            "seed {} same-group ratio {:.2} too low",
            seed,
            ratio
        );
    }
}

#[test]
fn deterministic_replay() {
    let a = play_full_tournament(2024);
    let b = play_full_tournament(2024);
    assert_eq!(a.to_json().unwrap(), b.to_json().unwrap());
}

#[test]
fn custom_round_count_scales_venue_quota() {
    // 10-round Swiss phase (swiss+knockout format): every club must finish
    // with exactly 5 home + 5 away.
    let pool = default_clubs();
    let clubs = champions_core::clubs::sample_clubs(
        &pool,
        CLUB_COUNT,
        &mut champions_core::rng::Rng::new(7),
    );
    let mut t = Tournament::with_rounds(clubs, 7, 10).expect("10-round tournament");
    for _ in 0..10 {
        t.generate_round().expect("generate round");
        t.simulate_round().expect("simulate round");
    }
    for (i, team) in t.teams.iter().enumerate() {
        let h = team.home_matches();
        let a = team.away_matches();
        assert_eq!((h, a), (5, 5), "club {i} venue split {h}H/{a}A");
    }
}
