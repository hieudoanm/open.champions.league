/**
 * E2E screenshot capture — serves the static export (out/) under the
 * production basePath and drives the simulator in headless Chromium,
 * saving PNGs into ../screenshots/.
 *
 * Covers: landing page, setup, and every simulator tab across a full
 * 15-round tournament (plus dark theme and mobile viewport).
 *
 * Usage: pnpm e2e:screenshots   (run `pnpm build` first if out/ is stale)
 * Requires: playwright or @playwright/test in devDependencies
 *           (or PLAYWRIGHT_PKG=/abs/path/to/playwright).
 */

import { createServer } from 'node:http';
import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
for (const spec of [
  'playwright',
  '@playwright/test',
  process.env.PLAYWRIGHT_PKG
].filter(Boolean)) {
  try {
    ({ chromium } = require(spec));
    break;
  } catch {
    // try next candidate
  }
}
if (!chromium) {
  console.error(
    'playwright not found — run `pnpm add -D playwright` in packages/landing'
  );
  process.exit(1);
}

const ROOT = fileURLToPath(new URL('..', import.meta.url)); // packages/landing/
const OUT_DIR = join(ROOT, 'out');
const SHOTS_DIR = join(ROOT, 'screenshots');
const BASE_PATH = '/open.champions.league';
const VIEWPORT = { width: 1600, height: 900 }; // 16:9
const SEED = '42';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

async function resolveFile(urlPath) {
  // Strip the production basePath, then map to out/.
  let p = decodeURIComponent(urlPath);
  if (p.startsWith(BASE_PATH)) p = p.slice(BASE_PATH.length) || '/';
  let file = normalize(join(OUT_DIR, p));
  if (!file.startsWith(OUT_DIR)) return null;
  const s = await stat(file).catch(() => null);
  if (s?.isDirectory()) {
    const idx = join(file, 'index.html');
    file = (await stat(idx).catch(() => null))?.isFile() ? idx : `${file}.html`;
  } else if (!extname(file)) file += '.html';
  return (await stat(file).catch(() => null))?.isFile() ? file : null;
}

function serve() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const file = await resolveFile(new URL(req.url, 'http://x').pathname);
      if (!file) {
        res.writeHead(404).end('not found');
        return;
      }
      res.writeHead(200, {
        'content-type': MIME[extname(file)] ?? 'application/octet-stream'
      });
      res.end(await readFile(file));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const server = await serve();
const port = server.address().port;
const base = `http://127.0.0.1:${port}${BASE_PATH}`;

const shot = async (page, name) => {
  await page.waitForTimeout(400); // fonts/wasm/animations settle
  const file = `${name}.png`;
  await page.screenshot({ path: join(SHOTS_DIR, file) });
  console.log(`saved screenshots/${file}`);
};

try {
  await rm(SHOTS_DIR, { recursive: true, force: true });
  await mkdir(SHOTS_DIR, { recursive: true });

  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: VIEWPORT,
    deviceScaleFactor: 2
  });

  // 1 — landing page
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await shot(page, '01-landing');

  // 2 — simulator controls card (seed + club selection)
  await page.goto(`${base}/simulation/swiss/full/`, { waitUntil: 'networkidle' });
  await page.getByRole('spinbutton').fill(SEED);
  await shot(page, '02-setup');

  // 3 — apply seed via "New tournament", generate round 1
  await page.getByRole('button', { name: 'New tournament' }).click();
  await page
    .getByRole('button', { name: 'Generate Round 1' })
    .waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Generate Round 1' }).click();
  await shot(page, '03-overview-round1');

  // 4 — fixtures tab (manual entry + per-match sim)
  await page.getByRole('button', { name: 'Fixtures', exact: true }).click();
  await shot(page, '04-fixtures-round1');

  // 5 — swiss pairings tab
  await page
    .getByRole('button', { name: 'Pairings', exact: true })
    .click();
  await shot(page, '05-pairings-round1');

  // 6 — simulate round 1, then standings mid-tournament
  await page.getByRole('button', { name: 'Simulate Round 1' }).click();
  await page
    .getByRole('button', { name: 'Generate Round 2' })
    .waitFor({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Standings', exact: true }).click();
  await shot(page, '06-standings-round1');

  // Play rounds 2–8 for a mid-tournament state.
  for (let r = 2; r <= 8; r++) {
    await page
      .getByRole('button', { name: `Generate Round ${r}` })
      .click({ timeout: 30_000 });
    await page.getByRole('button', { name: `Simulate Round ${r}` }).click();
    await page.waitForTimeout(150);
  }
  await page.getByRole('button', { name: 'Statistics', exact: true }).click();
  await shot(page, '07-statistics-mid');
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await shot(page, '08-history-mid');
  await page.getByRole('button', { name: 'Teams', exact: true }).click();
  await shot(page, '09-teams-mid');

  // Finish rounds 9–15.
  for (let r = 9; r <= 15; r++) {
    await page
      .getByRole('button', { name: `Generate Round ${r}` })
      .click({ timeout: 30_000 });
    await page.getByRole('button', { name: `Simulate Round ${r}` }).click();
    await page.waitForTimeout(150);
  }
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await shot(page, '10-final-overview');
  await page.getByRole('button', { name: 'Standings', exact: true }).click();
  await shot(page, '11-final-standings');

  // 12 — dark theme (navbar toggle)
  await page.getByRole('button', { name: 'Toggle dark mode' }).first().click();
  await shot(page, '12-dark-standings');
  await page.getByRole('button', { name: 'Toggle dark mode' }).first().click();

  // 13 — mobile viewport, landing + simulator
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  await mobile.goto(`${base}/`, { waitUntil: 'networkidle' });
  await shot(mobile, '13-mobile-landing');
  await mobile.goto(`${base}/simulation/swiss/full/`, { waitUntil: 'networkidle' });
  await shot(mobile, '14-mobile-simulator');
  await mobile.close();

  await browser.close();
} finally {
  server.close();
}
