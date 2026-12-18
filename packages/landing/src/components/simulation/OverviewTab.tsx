'use client';

import type { Standing, Tournament, TournamentInfo } from '@/lib/types';
import { fmtPts } from '@/lib/derive';
import type { Tab } from './types-shared';

interface Props {
  tournament: Tournament;
  standings: Standing[];
  info: TournamentInfo | null;
  onNavigate: (tab: Tab) => void;
}

export default function OverviewTab({
  tournament,
  standings,
  info,
  onNavigate
}: Props) {
  const current = tournament.rounds[tournament.rounds.length - 1];
  const played = tournament.rounds.reduce(
    (n, r) => n + r.matches.filter((m) => m.home_goals !== null).length,
    0
  );
  const top8 = standings.slice(0, 8);
  const bottom8 = standings.slice(-8);

  return (
    <div className="grid gap-4">
      {info?.complete && info.champion && (
        <div className="alert border-base-300 bg-base-100 shadow">
          <span className="text-lg font-bold">
            🏆 {info.champion} are champions
          </span>
        </div>
      )}

      <div className="stats stats-vertical w-full sm:stats-horizontal shadow bg-base-100">
        <div className="stat">
          <div className="stat-title">Current round</div>
          <div className="stat-value text-2xl">
            {current ? current.number : '—'}
            <span className="text-sm font-normal">
              / {tournament.rounds_total}
            </span>
          </div>
        </div>
        <div className="stat">
          <div className="stat-title">Matches played</div>
          <div className="stat-value text-2xl">{played}</div>
          <div className="stat-desc">of {tournament.rounds_total * 16}</div>
        </div>
        <div className="stat">
          <div className="stat-title">Leader</div>
          <div className="stat-value text-2xl">{info?.leader?.name ?? '—'}</div>
          <div className="stat-desc">
            {info?.leader ? `${fmtPts(info.leader.points)} pts` : ''}
          </div>
        </div>
        <div className="stat">
          <div className="stat-title">Seed</div>
          <div className="stat-value text-2xl">{tournament.seed}</div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card bg-base-100 shadow">
          <div className="card-body">
            <h2 className="card-title text-base">Top 8</h2>
            <ul className="space-y-1 text-sm">
              {top8.map((s) => (
                <li key={s.club} className="flex items-center gap-2">
                  <span className="badge badge-sm">{s.rank}</span>
                  <span className="flex-1 truncate font-medium">{s.name}</span>
                  <span className="">{s.country}</span>
                  <span className="font-semibold">{fmtPts(s.points)}</span>
                </li>
              ))}
            </ul>
            <button
              className="btn btn-ghost btn-sm self-start"
              onClick={() => onNavigate('standings')}
            >
              Full standings →
            </button>
          </div>
        </div>

        <div className="card bg-base-100 shadow">
          <div className="card-body">
            <h2 className="card-title text-base">Bottom 8</h2>
            <ul className="space-y-1 text-sm">
              {bottom8.map((s) => (
                <li key={s.club} className="flex items-center gap-2">
                  <span className="badge badge-sm badge-neutral">{s.rank}</span>
                  <span className="flex-1 truncate font-medium">{s.name}</span>
                  <span className="">{s.country}</span>
                  <span className="font-semibold">{fmtPts(s.points)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {current && (
        <div className="card bg-base-100 shadow">
          <div className="card-body">
            <h2 className="card-title text-base">
              Round {current.number} fixtures{' '}
              <span className="badge badge-sm">
                {current.matches.filter((m) => m.home_goals !== null).length}/16
                played
              </span>
            </h2>
            <div className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {current.matches.slice(0, 8).map((m) => (
                <div
                  key={`${m.home}-${m.away}`}
                  className="flex items-center gap-2"
                >
                  <span className="flex-1 truncate text-right">
                    {tournament.clubs[m.home].name}
                  </span>
                  <span className="font-mono">
                    {m.home_goals === null
                      ? 'vs'
                      : `${m.home_goals}–${m.away_goals}`}
                  </span>
                  <span className="flex-1 truncate">
                    {tournament.clubs[m.away].name}
                  </span>
                </div>
              ))}
            </div>
            <button
              className="btn btn-ghost btn-sm self-start"
              onClick={() => onNavigate('fixtures')}
            >
              All fixtures →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
