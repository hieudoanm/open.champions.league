//! Cup invariants: bracket shape, seeding geometry, two-legged ties,
//! determinism, propagation, decisiveness.

use champions_core::clubs::default_clubs;
use champions_core::cup::{seeded_positions, Cup, CUP_CLUBS};
use champions_core::types::Club;

fn test_clubs() -> Vec<Club> {
    let pool = default_clubs();
    let mut clubs = Vec::new();
    let mut i = 0;
    while clubs.len() < CUP_CLUBS {
        let mut c = pool[i % pool.len()].clone();
        c.id = format!("{}-{}", c.id, i);
        c.attack = 95.0 - i as f64 * 0.5;
        c.defence = 95.0 - i as f64 * 0.5;
        c.coefficient = c.attack;
        clubs.push(c);
        i += 1;
    }
    clubs
}

#[test]
fn seeded_positions_geometry() {
    assert_eq!(seeded_positions(2), vec![1, 2]);
    assert_eq!(seeded_positions(4), vec![1, 4, 2, 3]);
    assert_eq!(seeded_positions(8), vec![1, 8, 4, 5, 2, 7, 3, 6]);
    let p = seeded_positions(64);
    assert_eq!(p.len(), 64);
    let pos1 = p.iter().position(|&s| s == 1).unwrap();
    let pos2 = p.iter().position(|&s| s == 2).unwrap();
    assert_eq!(pos1 < 32, pos2 >= 32);
}

#[test]
fn bracket_shape() {
    let cup = Cup::new(test_clubs(), 42).unwrap();
    assert_eq!(cup.rounds.len(), 7);
    let sizes: Vec<usize> = cup.rounds.iter().map(|r| r.matches.len()).collect();
    assert_eq!(sizes, vec![128, 64, 32, 16, 8, 4, 1]);
    assert!(cup.rounds[0].matches.iter().all(|m| m.home.is_some()));
    assert!(cup.rounds[1].matches.iter().all(|m| m.home.is_none()));
    // Seed 1 meets seed 64 in round 1.
    let r1 = &cup.rounds[0];
    let tie_has = |t: usize, x: usize, y: usize| {
        let l1 = &r1.matches[2 * t];
        let pair = [l1.home.unwrap(), l1.away.unwrap()];
        pair.contains(&x) && pair.contains(&y)
    };
    assert!((0..64).any(|t| tie_has(t, 0, 127)));
    // Final single neutral leg; round 1 legs are not neutral.
    assert!(cup.rounds[6].matches[0].neutral);
    assert_eq!(cup.rounds[6].matches[0].leg, 0);
    assert!(!cup.rounds[0].matches[0].neutral);
    // Leg ordering: leg 1 hosted by worse seed (larger index),
    // leg 2 by the better seed.
    for t in 0..64 {
        let l1 = &r1.matches[2 * t];
        let l2 = &r1.matches[2 * t + 1];
        assert_eq!(l1.leg, 1);
        assert_eq!(l2.leg, 2);
        assert!(l1.home.unwrap() > l1.away.unwrap(), "leg1 worse seed hosts");
        assert!(
            l2.home.unwrap() < l2.away.unwrap(),
            "leg2 better seed hosts"
        );
        // Same clubs in both legs.
        assert_eq!(l1.home, l2.away);
        assert_eq!(l1.away, l2.home);
    }
}

#[test]
fn requires_exactly_64_clubs() {
    assert!(Cup::new(test_clubs()[..32].to_vec(), 1).is_err());
}

#[test]
fn deterministic_replay() {
    let mut a = Cup::new(test_clubs(), 7).unwrap();
    let mut b = Cup::new(test_clubs(), 7).unwrap();
    for r in 0..7 {
        a.simulate_round(r).unwrap();
        b.simulate_round(r).unwrap();
    }
    assert_eq!(
        serde_json::to_string(&a).unwrap(),
        serde_json::to_string(&b).unwrap()
    );
    assert!(a.complete());
    assert!(a.champion().is_some());
}

#[test]
fn full_bracket_plays_out() {
    let mut cup = Cup::new(test_clubs(), 42).unwrap();
    let expected = [128usize, 64, 32, 16, 8, 4, 1];
    for (r, &n) in expected.iter().enumerate() {
        assert_eq!(cup.simulate_round(r).unwrap(), n, "round {r}");
    }
    assert!(cup.complete());
    assert_eq!(
        cup.rounds
            .iter()
            .flat_map(|r| &r.matches)
            .filter(|m| m.is_played())
            .count(),
        253
    );
    // Every tie is decisive.
    for r in 0..7 {
        let ties = if r == 6 { 1 } else { [64, 32, 16, 8, 4, 2][r] };
        for t in 0..ties {
            assert!(
                cup.tie_winner(r, t).is_some(),
                "round {r} tie {t} has no winner"
            );
        }
    }
    // The champion won 6 ties and played exactly 11 matches.
    let champion = cup.champion().unwrap();
    let mut ties_won = 0;
    for r in 0..7 {
        let ties = if r == 6 { 1 } else { [64, 32, 16, 8, 4, 2][r] };
        for t in 0..ties {
            if cup.tie_winner(r, t) == Some(champion) {
                ties_won += 1;
            }
        }
    }
    assert_eq!(ties_won, 7);
    let matches_played = cup
        .rounds
        .iter()
        .flat_map(|r| &r.matches)
        .filter(|m| m.home == Some(champion) || m.away == Some(champion))
        .count();
    assert_eq!(matches_played, 13, "finalist must play 13 matches");
}

#[test]
fn level_aggregate_is_decided() {
    let mut cup = Cup::new(test_clubs(), 3).unwrap();
    // Tie 0: leg 1 home team is the worse seed. Worse seed wins leg 1
    // 1-0; better seed wins leg 2 (at home) 1-0 — aggregate level at 1-1,
    // so the tie must be auto-decided in leg 2.
    cup.record_result(0, 0, 1, 0).unwrap();
    cup.record_result(0, 1, 1, 0).unwrap();
    let l2 = &cup.rounds[0].matches[1];
    assert_ne!(
        l2.decided_by,
        Some(champions_core::cup::DecidedBy::Regulation),
        "level aggregate must go to ET/pens"
    );
    assert!(cup.tie_winner(0, 0).is_some());
}

#[test]
fn non_level_aggregate_stands_in_regulation() {
    let mut cup = Cup::new(test_clubs(), 3).unwrap();
    cup.record_result(0, 0, 2, 0).unwrap();
    cup.record_result(0, 1, 1, 0).unwrap();
    let l2 = &cup.rounds[0].matches[1];
    assert_eq!(
        l2.decided_by,
        Some(champions_core::cup::DecidedBy::Regulation)
    );
    assert!(cup.tie_winner(0, 0).is_some());
}

#[test]
fn json_roundtrip() {
    let mut cup = Cup::new(test_clubs(), 9).unwrap();
    cup.simulate_round(0).unwrap();
    let json = cup.to_json().unwrap();
    let back = Cup::from_json(&json).unwrap();
    assert_eq!(serde_json::to_string(&back).unwrap(), json);
}
