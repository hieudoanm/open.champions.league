# 12 — Operations

## Common commands

```bash
make ci                     # fmt + clippy + test + build (Rust)
make wasm                   # rebuild crates/champions-wasm/pkg
pnpm install && pnpm build  # turbo: wasm pkg → landing out/
pnpm --filter @open.champions.league/landing dev
```

## Troubleshooting

- **Landing 404s on assets in dev**: ensure `make wasm` ran (the dev
  script auto-builds via `sync-wasm.mjs`, which shells out to
  `make -C ../../.. wasm`).
- **`wasm-bindgen` missing**: install the CLI matching the
  `wasm-bindgen` crate version (`cargo install wasm-bindgen-cli
--version <ver>`).
- **Pairing panic "no feasible matching"**: should not happen — blossom
  guarantees max-cardinality; if it does, the no-rematch graph is too
  constrained for the remaining rounds (report with the seed).
- **Stale save**: clear `localStorage` key `ucl-tournament-v1` or use New.

## Release notes

- `champions-league.json` (CLI) and the landing localStorage save are the
  only persistence formats; both are plain JSON `Tournament` state.
