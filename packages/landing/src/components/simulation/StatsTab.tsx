'use client';

import type {
  TournamentStats,
  TeamStatLine,
  MatchHighlight
} from '@/lib/types';

function Stat({
  label,
  value,
  sub
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
}) {
  return (
    <div className="stat bg-base-100 rounded-box border border-base-300 p-3">
      <div className="stat-title text-xs">{label}</div>
      <div className="stat-value text-lg">{value}</div>
      {sub && <div className="stat-desc text-xs">{sub}</div>}
    </div>
  );
}

function Highlight({ h }: { h: MatchHighlight }) {
  return (
    <span>
      R{h.round} {h.home} {h.home_goals}–{h.away_goals} {h.away}
    </span>
  );
}

function TeamLine({ t }: { t: TeamStatLine | null }) {
  if (!t) return <span className="">—</span>;
  const value = Number.isInteger(t.value)
    ? String(t.value)
    : t.value.toFixed(2);
  return (
    <span>
      {t.name} <span className="">({value})</span>
    </span>
  );
}

export default function StatsTab({ stats }: { stats: TournamentStats }) {
  const maxBucket = Math.max(1, ...stats.points_distribution.map(([, n]) => n));

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Stat
          label="Matches played"
          value={`${stats.matches_played}/${stats.matches_total}`}
        />
        <Stat label="Goals scored" value={stats.goals_scored} />
        <Stat
          label="Avg goals / match"
          value={stats.goals_per_match.toFixed(2)}
        />
        <Stat
          label="W / D / L"
          value={`${stats.wins} / ${stats.draws} / ${stats.losses}`}
        />
        <Stat
          label="Highest-scoring"
          value={
            stats.highest_scoring ? (
              <Highlight h={stats.highest_scoring} />
            ) : (
              '—'
            )
          }
        />
        <Stat
          label="Biggest victory"
          value={
            stats.biggest_victory ? (
              <Highlight h={stats.biggest_victory} />
            ) : (
              '—'
            )
          }
        />
        <Stat
          label="Most goals (club)"
          value={<TeamLine t={stats.most_goals_club} />}
        />
        <Stat label="Best attack" value={<TeamLine t={stats.best_attack} />} />
        <Stat
          label="Best defence"
          value={<TeamLine t={stats.best_defence} />}
        />
        <Stat
          label="Highest Buchholz"
          value={<TeamLine t={stats.highest_buchholz} />}
        />
        <Stat
          label="Biggest upset"
          value={
            stats.biggest_upset ? <Highlight h={stats.biggest_upset} /> : '—'
          }
          sub={
            stats.upset_point_gap > 0
              ? `gap ${stats.upset_point_gap.toFixed(1)} pts`
              : undefined
          }
        />
        <Stat
          label="Most consecutive wins"
          value={<TeamLine t={stats.most_consecutive_wins} />}
        />
        <Stat
          label="Most consecutive unbeaten"
          value={<TeamLine t={stats.most_consecutive_unbeaten} />}
        />
        <Stat
          label="Best home record"
          value={<TeamLine t={stats.best_home} />}
        />
        <Stat
          label="Best away record"
          value={<TeamLine t={stats.best_away} />}
        />
      </div>

      <div className="card bg-base-100 shadow">
        <div className="card-body">
          <h2 className="card-title text-base">Points distribution</h2>
          <div className="space-y-1">
            {stats.points_distribution.map(([pts, count]) => (
              <div key={pts} className="flex items-center gap-2 text-sm">
                <span className="w-10 text-right font-mono">
                  {pts.toFixed(1)}
                </span>
                <div
                  className="bg-primary/70 h-4 rounded"
                  style={{ width: `${(count / maxBucket) * 60}%` }}
                />
                <span className="">{count} clubs</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
