use crate::types::Club;

const CLUBS_CSV: &str = include_str!("../data/clubs.csv");

/// Parse the embedded club database CSV (`id,name,country,coefficient,attack,defence`).
pub fn parse_clubs_csv(csv: &str) -> anyhow::Result<Vec<Club>> {
    let mut clubs = Vec::new();
    for (lineno, line) in csv.lines().enumerate() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') || lineno == 0 {
            continue;
        }
        let cols: Vec<&str> = line.split(',').map(str::trim).collect();
        if cols.len() < 6 {
            anyhow::bail!("clubs.csv line {}: expected 6 columns", lineno + 1);
        }
        clubs.push(Club {
            id: cols[0].to_string(),
            name: cols[1].to_string(),
            country: cols[2].to_string(),
            coefficient: cols[3]
                .parse()
                .map_err(|_| anyhow::anyhow!("clubs.csv line {}: bad coefficient", lineno + 1))?,
            attack: cols[4]
                .parse()
                .map_err(|_| anyhow::anyhow!("clubs.csv line {}: bad attack", lineno + 1))?,
            defence: cols[5]
                .parse()
                .map_err(|_| anyhow::anyhow!("clubs.csv line {}: bad defence", lineno + 1))?,
        });
    }
    Ok(clubs)
}

/// The built-in club database (~56 European clubs).
pub fn default_clubs() -> Vec<Club> {
    parse_clubs_csv(CLUBS_CSV).expect("embedded clubs.csv must parse")
}

/// Deterministically pick `count` clubs from `pool` using `rng`.
pub fn sample_clubs(pool: &[Club], count: usize, rng: &mut crate::rng::Rng) -> Vec<Club> {
    let mut indices: Vec<usize> = (0..pool.len()).collect();
    // Partial Fisher–Yates for the first `count` slots.
    for i in 0..count.min(indices.len()) {
        let j = i + rng.gen_range((indices.len() - i) as u64) as usize;
        indices.swap(i, j);
    }
    indices[..count.min(indices.len())]
        .iter()
        .map(|&i| pool[i].clone())
        .collect()
}
