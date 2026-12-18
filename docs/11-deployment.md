# 11 — Deployment

- Landing builds to `packages/landing/out/` (`output: "export"`) and
  deploys to **GitHub Pages** at
  `https://hieudoanm.github.io/open.champions.league/`.
- `basePath`/`assetPrefix` are `/open.champions.league` in
  production only, so `pnpm dev` stays at `/`.
- CI (`.github/workflows/ci.yaml`): `rust-quality` (fmt/clippy/test/wasm32
  check), `cli-build` matrix smoke test, `landing-build` (wasm → pnpm
  typecheck/lint/test/build → Pages artifact), `landing-deploy` on `master`.
- The WASM bundle is emitted by Turbopack as a static asset — no server
  code, works fully offline after first load.
