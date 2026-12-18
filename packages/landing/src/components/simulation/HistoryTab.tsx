'use client';

import type { Tournament } from '@/lib/types';

export default function HistoryTab({ tournament }: { tournament: Tournament }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {tournament.rounds.map((r) => (
        <div key={r.number} className="card bg-base-100 shadow">
          <div className="card-body p-3">
            <h3 className="text-sm font-bold">
              Round {r.number}{' '}
              <span className="badge badge-xs">
                {r.matches.filter((m) => m.home_goals !== null).length}/16
              </span>
            </h3>
            <div className="grid gap-y-0.5 text-sm">
              {r.matches.map((m, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-right">
                    {tournament.clubs[m.home].name}
                  </span>
                  <span className="font-mono text-xs">
                    {m.home_goals === null
                      ? 'vs'
                      : `${m.home_goals}–${m.away_goals}`}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {tournament.clubs[m.away].name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ))}
      {tournament.rounds.length === 0 && (
        <div className="alert">No rounds played yet.</div>
      )}
    </div>
  );
}
