'use client';

import { useState } from 'react';
import { PiCaretDown, PiCaretRight } from 'react-icons/pi';
import type { Standing, Tournament } from '@/lib/types';
import { fmtPts } from '@/lib/derive';

interface Props {
  tournament: Tournament;
  standings: Standing[];
}

interface TeamMatch {
  round: number;
  isHome: boolean;
  opp: number;
  hg: number;
  ag: number;
}

/** All played matches for `club`, in round order. */
function matchesFor(t: Tournament, club: number): TeamMatch[] {
  const out: TeamMatch[] = [];
  for (const r of t.rounds) {
    for (const m of r.matches) {
      if (m.home_goals === null || m.away_goals === null) continue;
      if (m.home === club) {
        out.push({
          round: r.number,
          isHome: true,
          opp: m.away,
          hg: m.home_goals,
          ag: m.away_goals
        });
      } else if (m.away === club) {
        out.push({
          round: r.number,
          isHome: false,
          opp: m.home,
          hg: m.away_goals,
          ag: m.home_goals
        });
      }
    }
  }
  return out;
}

export default function TeamsTab({ tournament, standings }: Props) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="card bg-base-100 shadow overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            <th></th>
            <th>#</th>
            <th>Club</th>
            <th>Country</th>
            <th>P</th>
            <th>W</th>
            <th>D</th>
            <th>L</th>
            <th>GF</th>
            <th>GA</th>
            <th>GD</th>
            <th className="text-right">Pts</th>
            <th className="text-right">Buchholz</th>
            <th className="text-right">UEFA</th>
            <th className="text-right">ATK</th>
            <th className="text-right">DEF</th>
            <th className="text-right">H/A</th>
          </tr>
        </thead>
        <tbody>
          {[...standings]
            .sort((a, b) => a.rank - b.rank)
            .map((s) => {
              const c = tournament.clubs[s.club];
              const expanded = open === s.club;
              const matches = expanded ? matchesFor(tournament, s.club) : [];
              return (
                <TeamRows
                  key={c.id}
                  s={s}
                  c={c}
                  tournament={tournament}
                  expanded={expanded}
                  matches={matches}
                  onToggle={() => setOpen(expanded ? null : s.club)}
                />
              );
            })}
        </tbody>
      </table>
    </div>
  );
}

function TeamRows({
  s,
  c,
  tournament,
  expanded,
  matches,
  onToggle
}: {
  s: Standing;
  c: Tournament['clubs'][number];
  tournament: Tournament;
  expanded: boolean;
  matches: TeamMatch[];
  onToggle: () => void;
}) {
  return (
    <>
      <tr className="hover cursor-pointer" onClick={onToggle}>
        <td className="w-6">
          {expanded ? (
            <PiCaretDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <PiCaretRight className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </td>
        <td>{s.rank}</td>
        <td className="font-medium">{c.name}</td>
        <td className="text-xs">{c.country}</td>
        <td>{s.played}</td>
        <td>{s.wins}</td>
        <td>{s.draws}</td>
        <td>{s.losses}</td>
        <td>{s.gf}</td>
        <td>{s.ga}</td>
        <td>{s.gd > 0 ? `+${s.gd}` : s.gd}</td>
        <td className="text-right font-bold">{fmtPts(s.points)}</td>
        <td className="text-right">{fmtPts(s.buchholz)}</td>
        <td className="text-right">{c.coefficient.toFixed(2)}</td>
        <td className="text-right">{c.attack.toFixed(2)}</td>
        <td className="text-right">{c.defence.toFixed(2)}</td>
        <td className="text-right text-xs">
          {s.home_matches}H/{s.away_matches}A
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={17}>
            <div className="grid gap-y-0.5 py-2 pl-8 text-sm">
              {matches.map((m, i) => {
                const opp = tournament.clubs[m.opp];
                const diff = m.hg - m.ag;
                const result = diff > 0 ? 'W' : diff < 0 ? 'L' : 'D';
                const tone = 'font-semibold';
                return (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-8 font-mono text-xs">R{m.round}</span>
                    <span className="w-4 text-xs">{m.isHome ? 'H' : 'A'}</span>
                    <span className="min-w-0 flex-1 truncate">{opp.name}</span>
                    <span className="font-mono text-xs">
                      {m.hg}–{m.ag}
                    </span>
                    <span className={`w-4 text-xs ${tone}`}>{result}</span>
                  </div>
                );
              })}
              {matches.length === 0 && (
                <span className="text-xs">No matches played yet.</span>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
