#!/usr/bin/env node
// Sync packages/data/csv/participants_*.csv → src/data/*.json.
// Run automatically by `dev`/`build`; also runnable standalone.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const csvDir = join(here, '../../data/csv');
const outDir = join(here, '../src/data');

const slug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const parse = (path) => {
  const rows = readFileSync(path, 'utf8').trim().split('\n');
  return rows.slice(1).map((line) => {
    // Simple CSV split — fields contain no commas in this dataset.
    const [association, associationRank, league, club, clubRank, rating] =
      line.split(',');
    return {
      id: slug(club),
      name: club,
      association,
      associationRank: Number(associationRank),
      league,
      clubRank: Number(clubRank),
      rating: Number(rating)
    };
  });
};

const JOBS = [
  // [csv name, json name, expected count]
  ['participants_swiss.csv', 'participants.json', 32],
  ['participants_league.csv', 'league_participants.json', 16],
  ['participants_cup.csv', 'participants128.json', 128]
];

for (const [csvName, jsonName, expected] of JOBS) {
  const participants = parse(join(csvDir, csvName));
  if (participants.length !== expected) {
    console.error(
      `expected ${expected} participants in ${csvName}, got ${participants.length}`
    );
    process.exit(1);
  }
  const outPath = join(outDir, jsonName);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(participants, null, 2) + '\n');
  console.log(
    `wrote ${participants.length} participants → src/data/${jsonName}`
  );
}
