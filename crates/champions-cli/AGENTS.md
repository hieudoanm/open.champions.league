# crates/champions-cli

`champions-league` binary — thin clap shell over `champions-core`. All
logic lives in the core crate; this crate only parses args, loads/saves
the JSON tournament state (`--state`, default `champions-league.json`)
and prints tables.

Commands: `new`, `fixtures`, `simulate`, `result`, `standings`, `stats`,
`info`, `export`. See root AGENTS.md for workspace conventions.
