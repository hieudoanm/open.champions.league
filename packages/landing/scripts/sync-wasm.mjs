#!/usr/bin/env node
// Ensure crates/champions-wasm/pkg exists (build it if missing), then verify
// the workspace package resolves. The landing imports `@champions/wasm`
// directly — Turbopack bundles the glue + wasm asset.
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const pkgDir = join(here, '../../../crates/champions-wasm/pkg');
const wasm = join(pkgDir, 'champions_wasm_bg.wasm');
const glue = join(pkgDir, 'champions_wasm.js');

if (!existsSync(wasm) || !existsSync(glue)) {
  console.log('champions-wasm pkg missing — building (cargo + wasm-bindgen)…');
  execSync('make -C ../../.. wasm', { stdio: 'inherit', cwd: here });
}
if (!existsSync(wasm) || !existsSync(glue)) {
  console.error('failed to produce crates/champions-wasm/pkg');
  process.exit(1);
}
console.log('wasm pkg ready:', pkgDir);
