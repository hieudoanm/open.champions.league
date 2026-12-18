# 08 — Tech Stack

- **Rust 2021** — engine; `serde`/`serde_json` state, `anyhow`/`thiserror`
  errors, `clap` CLI, custom deterministic `Rng` (no external RNG dep in
  pairing paths).
- **wasm-bindgen** (`--target web`) — `@champions/wasm` package; pkg built
  by `make wasm` (workspace-root `target/wasm32-unknown-unknown`).
- **Next.js 16** (Turbopack) + **React 19** — `output: "export"` static
  site, `basePath`/`assetPrefix` = `/open.champions.league` in
  production.
- **Tailwind CSS 4** + **DaisyUI 5** — themes `ucl-light`/`ucl-dark`.
- **pnpm + turbo** monorepo; **vitest** unit tests; **Playwright** e2e.
- Tooling: husky + lint-staged (prettier, rustfmt), commitlint,
  renovate.json, GitHub Actions CI.
