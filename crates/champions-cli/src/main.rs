//! `champions-league` — UEFA Champions League Swiss-system simulator CLI.
//! All logic lives in `champions-core`; this binary parses args, loads/saves
//! the JSON tournament state and prints tables.

use anyhow::{bail, Context, Result};
use champions_core::clubs::{default_clubs, parse_clubs_csv};
use champions_core::tournament::sample_tournament;
use champions_core::types::Club;
use champions_core::types::Tournament;
use clap::{Parser, Subcommand};
use std::path::PathBuf;

#[derive(Parser)]
#[command(
    name = "champions-league",
    version,
    about = "UEFA Champions League Swiss-system simulator"
)]
struct Cli {
    /// Tournament state file (JSON).
    #[arg(long, global = true, default_value = "champions-league.json")]
    state: PathBuf,

    #[command(subcommand)]
    cmd: Cmd,
}

#[derive(Subcommand)]
enum Cmd {
    /// Create a new tournament (32 clubs, 15 rounds).
    New {
        /// Random seed for reproducibility.
        #[arg(long, default_value_t = 1)]
        seed: u64,
        /// Pick 32 clubs at random from the built-in database.
        #[arg(long)]
        random: bool,
        /// CSV file with custom clubs (id,name,country,coefficient,attack,defence).
        #[arg(long)]
        clubs: Option<PathBuf>,
        /// Tournament name.
        #[arg(long, default_value = "UEFA Champions League")]
        name: String,
    },
    /// Generate fixtures for the next round.
    Fixtures,
    /// Simulate matches: whole round, one match, or everything remaining.
    Simulate {
        /// Round number (1-based). Defaults to the current round.
        #[arg(long)]
        round: Option<usize>,
        /// Match index within the round (0-based). Requires --round.
        #[arg(long)]
        m: Option<usize>,
    },
    /// Enter a manual scoreline.
    Result {
        /// Round number (1-based).
        #[arg(long)]
        round: usize,
        /// Match index within the round (0-based).
        #[arg(long)]
        m: usize,
        #[arg(long)]
        home: u16,
        #[arg(long)]
        away: u16,
    },
    /// Show the current standings.
    Standings,
    /// Show tournament statistics.
    Stats,
    /// Show tournament info and progress.
    Info,
    /// Export the full tournament state as JSON to stdout.
    Export,
}

fn load(path: &PathBuf) -> Result<Tournament> {
    let text =
        std::fs::read_to_string(path).with_context(|| format!("cannot read {}", path.display()))?;
    Tournament::from_json(&text)
}

fn save(t: &Tournament, path: &PathBuf) -> Result<()> {
    std::fs::write(path, t.to_json()?).with_context(|| format!("cannot write {}", path.display()))
}

fn fmt_points(p: f64) -> String {
    format!("{:.1}", p)
}

fn print_fixtures(t: &Tournament) {
    let Some(round) = t.current_round() else {
        println!("No fixtures yet — run `fixtures` to generate round 1.");
        return;
    };
    println!("Round {} fixtures", round.number);
    for (i, m) in round.matches.iter().enumerate() {
        let flag = if m.same_group { "" } else { " ~" };
        let score = match (m.home_goals, m.away_goals) {
            (Some(h), Some(a)) => format!("  {}-{}", h, a),
            _ => String::new(),
        };
        println!(
            "  {:2}. {} vs {}{}{}",
            i + 1,
            t.clubs[m.home].name,
            t.clubs[m.away].name,
            flag,
            score
        );
    }
}

fn print_standings(t: &Tournament) {
    println!(
        "{:>3} {:<28} {:>2} {:>2} {:>2} {:>2} {:>3} {:>4} {:>4} {:>5} {:>6} {:>6}",
        "#", "Club", "P", "W", "D", "L", "GF", "GA", "GD", "Pts", "Buch", "ModBuch"
    );
    for s in t.standings() {
        println!(
            "{:>3} {:<28} {:>2} {:>2} {:>2} {:>2} {:>3} {:>4} {:>4} {:>5} {:>6.1} {:>6.1}",
            s.rank,
            s.name,
            s.played,
            s.wins,
            s.draws,
            s.losses,
            s.gf,
            s.ga,
            s.gd,
            fmt_points(s.points),
            s.buchholz,
            s.modified_buchholz
        );
    }
}

fn main() -> Result<()> {
    let cli = Cli::parse();
    match cli.cmd {
        Cmd::New {
            seed,
            random,
            clubs,
            name,
        } => {
            let mut t = if let Some(path) = clubs {
                let text = std::fs::read_to_string(&path)
                    .with_context(|| format!("cannot read {}", path.display()))?;
                let list = parse_clubs_csv(&text)?;
                let mut rng = champions_core::rng::Rng::new(seed);
                let picked = champions_core::clubs::sample_clubs(&list, 32, &mut rng);
                Tournament::new(picked, seed)?
            } else if random {
                sample_tournament(&default_clubs(), seed)?
            } else {
                // Default field: the top 32 clubs by UEFA coefficient.
                let mut ranked = default_clubs();
                ranked.sort_by(|a, b| {
                    b.coefficient
                        .partial_cmp(&a.coefficient)
                        .unwrap_or(std::cmp::Ordering::Equal)
                        .then_with(|| a.id.cmp(&b.id))
                });
                ranked.truncate(32);
                Tournament::new(ranked, seed)?
            };
            t.name = name;
            save(&t, &cli.state)?;
            println!(
                "Created '{}' with {} clubs, seed {}. State: {}",
                t.name,
                t.clubs.len(),
                t.seed,
                cli.state.display()
            );
        }
        Cmd::Fixtures => {
            let mut t = load(&cli.state)?;
            if t.current_round().is_some_and(|r| !r.is_complete()) {
                bail!("current round is not complete — simulate or enter results first");
            }
            t.generate_round()?;
            save(&t, &cli.state)?;
            print_fixtures(&t);
        }
        Cmd::Simulate { round, m } => {
            let mut t = load(&cli.state)?;
            match (round, m) {
                (Some(r), Some(mi)) => {
                    let ri = r - 1;
                    let (hg, ag) = t.simulate_match(ri, mi)?;
                    save(&t, &cli.state)?;
                    let mv = &t.rounds[ri].matches[mi];
                    println!(
                        "R{} M{}: {} {}-{} {}",
                        r,
                        mi + 1,
                        t.clubs[mv.home].name,
                        hg,
                        ag,
                        t.clubs[mv.away].name
                    );
                }
                (Some(r), None) => {
                    // Simulate all unplayed matches of round r.
                    let ri = r - 1;
                    let mut done = 0;
                    let count = t.rounds.get(ri).map(|rd| rd.matches.len()).unwrap_or(0);
                    for mi in 0..count {
                        if !t.rounds[ri].matches[mi].is_played() {
                            t.simulate_match(ri, mi)?;
                            done += 1;
                        }
                    }
                    save(&t, &cli.state)?;
                    println!("Simulated {} matches in round {}", done, r);
                }
                (None, Some(_)) => bail!("--m requires --round"),
                (None, None) => {
                    let done = t.simulate_round()?;
                    save(&t, &cli.state)?;
                    println!("Simulated {} matches", done);
                }
            }
        }
        Cmd::Result {
            round,
            m,
            home,
            away,
        } => {
            let mut t = load(&cli.state)?;
            t.record_result(round - 1, m, home, away)?;
            save(&t, &cli.state)?;
            let mv = &t.rounds[round - 1].matches[m];
            println!(
                "R{} M{}: {} {}-{} {}",
                round,
                m + 1,
                t.clubs[mv.home].name,
                home,
                away,
                t.clubs[mv.away].name
            );
        }
        Cmd::Standings => {
            let t = load(&cli.state)?;
            print_standings(&t);
        }
        Cmd::Stats => {
            let t = load(&cli.state)?;
            let s = t.stats();
            println!("Matches played: {}/{}", s.matches_played, s.matches_total);
            println!("Goals: {} ({:.2}/match)", s.goals_scored, s.goals_per_match);
            println!("W/D/L: {}/{}/{}", s.wins, s.draws, s.losses);
            if let Some(h) = &s.highest_scoring {
                println!(
                    "Highest scoring: R{} {} {}-{} {}",
                    h.round, h.home, h.home_goals, h.away_goals, h.away
                );
            }
            if let Some(h) = &s.biggest_victory {
                println!(
                    "Biggest victory: R{} {} {}-{} {}",
                    h.round, h.home, h.home_goals, h.away_goals, h.away
                );
            }
            if let Some(u) = &s.biggest_upset {
                println!(
                    "Biggest upset: R{} {} {}-{} {} ({} pts gap)",
                    u.round, u.home, u.home_goals, u.away_goals, u.away, s.upset_point_gap
                );
            }
            for (label, opt) in [
                ("Most goals", &s.most_goals_club),
                ("Best attack", &s.best_attack),
                ("Best defence", &s.best_defence),
                ("Highest Buchholz", &s.highest_buchholz),
                ("Most consecutive wins", &s.most_consecutive_wins),
                ("Most consecutive unbeaten", &s.most_consecutive_unbeaten),
                ("Best home record", &s.best_home),
                ("Best away record", &s.best_away),
            ] {
                if let Some(l) = opt {
                    println!("{}: {} ({:.1})", label, l.name, l.value);
                }
            }
            println!("Points distribution:");
            for (pts, count) in &s.points_distribution {
                println!("  {:.1} pts: {} clubs", pts, count);
            }
        }
        Cmd::Info => {
            let t = load(&cli.state)?;
            println!("{}", t.name);
            println!("Seed: {}", t.seed);
            println!("Clubs: {}", t.clubs.len());
            println!("Rounds played: {}/{}", t.rounds.len(), t.rounds_total);
            if let Some(r) = t.current_round() {
                println!(
                    "Current round {}: {}/{} matches played",
                    r.number,
                    r.played_count(),
                    r.matches.len()
                );
            }
            let standings = t.standings();
            if let Some(top) = standings.first() {
                println!("Leader: {} ({:.1} pts)", top.name, top.points);
            }
            if t.is_complete() {
                println!("CHAMPION: {}", standings[0].name);
            }
        }
        Cmd::Export => {
            let t = load(&cli.state)?;
            println!("{}", t.to_json()?);
        }
    }
    Ok(())
}

// Keep `Club` referenced for docs clarity in custom CSV flows.
#[allow(dead_code)]
fn _club_type(_: Club) {}
