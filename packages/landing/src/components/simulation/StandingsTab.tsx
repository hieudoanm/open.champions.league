'use client';

import type { Standing } from '@/lib/types';
import { fmtPts } from '@/lib/derive';

interface Props {
  standings: Standing[];
}

export default function StandingsTab({ standings }: Props) {
  return (
    <div className="card bg-base-100 shadow overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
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
            <th className="text-right">Mod.</th>
            <th className="text-right">H/A</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((s) => (
            <tr key={s.club} className={s.rank === 1 ? 'font-semibold' : ''}>
              <td>{s.rank}</td>
              <td>
                <span className="font-medium">{s.name}</span>
              </td>
              <td className="text-xs">{s.country}</td>
              <td>{s.played}</td>
              <td>{s.wins}</td>
              <td>{s.draws}</td>
              <td>{s.losses}</td>
              <td>{s.gf}</td>
              <td>{s.ga}</td>
              <td>{s.gd > 0 ? `+${s.gd}` : s.gd}</td>
              <td className="text-right font-bold">{fmtPts(s.points)}</td>
              <td className="text-right">{fmtPts(s.buchholz)}</td>
              <td className="text-right">{fmtPts(s.modified_buchholz)}</td>
              <td className="text-right text-xs">
                {s.home_matches}H/{s.away_matches}A
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
