import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import { fetchStatus } from '../api/status';
import LevelUpBanner from '../components/LevelUpBanner';
import SystemPanel from '../components/SystemPanel';
import { useAuth } from '../context/AuthContext';

function formatLogTimestamp(isoDate) {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StatusPage() {
  const { user, levelUpNotice, setUserData, dismissLevelUp } = useAuth();
  const [recentXpLogs, setRecentXpLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await fetchStatus();
      if (data?.user) {
        setUserData(data.user);
      }
      setRecentXpLogs(data?.recentXpLogs ?? []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load Hunter Status.'));
    } finally {
      setLoading(false);
    }
  }, [setUserData]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const level = user?.level ?? 1;
  const xp = user?.xp ?? 0;
  const xpToNext = user?.xpToNextLevel ?? level * 100;
  const xpPercent = Math.min(100, Math.round((xp / xpToNext) * 100));
  const streak = user?.streak?.current ?? 0;
  const longestStreak = user?.streak?.longest ?? 0;
  const completedToday = Boolean(user?.streak?.completedToday);
  const streakAtRisk = Boolean(user?.streak?.atRisk);
  const bossesDefeated = user?.bossesDefeated ?? 0;

  const statList = [
    { key: 'coding', label: 'Coding', value: user?.stats?.coding ?? 0 },
    { key: 'knowledge', label: 'Knowledge', value: user?.stats?.knowledge ?? 0 },
    { key: 'fitness', label: 'Fitness', value: user?.stats?.fitness ?? 0 },
    { key: 'discipline', label: 'Discipline', value: user?.stats?.discipline ?? 0 },
  ];

  return (
    <div className="space-y-4">
      {levelUpNotice && (
        <LevelUpBanner notice={levelUpNotice} onDismiss={dismissLevelUp} />
      )}

      {error && (
        <SystemPanel title="Sync Warning">
          <p className="text-sm text-sys-boss">{error}</p>
          <button
            type="button"
            onClick={loadStatus}
            className="system-btn mt-3 w-full border border-sys-accent bg-sys-accent/20 px-4 text-sm uppercase text-sys-heading hover:bg-sys-accent/30"
          >
            Retry Sync
          </button>
        </SystemPanel>
      )}

      <SystemPanel
        title="Status Window"
        subtitle={user?.username ? `HUNTER // ${user.username}` : 'LIVE DATABASE PROFILE'}
        badge={
          <span className="rounded-lg border border-sys-gold/60 bg-sys-gold/10 px-2.5 py-1 text-xs font-bold uppercase tracking-widest text-sys-gold">
            Rank {user?.rank ?? 'E'}
          </span>
        }
      >
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-sys-border/60 bg-sys-bg/70 p-2.5">
            <p className="text-xs uppercase tracking-wider text-sys-muted">Level</p>
            <p className="text-2xl font-bold text-sys-heading">{level}</p>
          </div>
          <div className="rounded-lg border border-sys-border/60 bg-sys-bg/70 p-2.5">
            <p className="text-xs uppercase tracking-wider text-sys-muted">Rank</p>
            <p className="text-2xl font-bold text-sys-gold">{user?.rank ?? 'E'}</p>
          </div>
          <div className="rounded-lg border border-sys-border/60 bg-sys-bg/70 p-2.5">
            <p className="text-xs uppercase tracking-wider text-sys-muted">Streak</p>
            <p className="text-2xl font-bold text-sys-gold">{streak}d</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-sys-border/50 bg-sys-bg/60 px-3 py-2">
            <span className="uppercase tracking-wider text-sys-muted">Best Streak</span>
            <span className="font-bold text-sys-gold">{longestStreak}d</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-sys-boss/40 bg-sys-boss/10 px-3 py-2">
            <span className="uppercase tracking-wider text-sys-boss">Bosses</span>
            <span className="font-bold text-sys-boss">{bossesDefeated}</span>
          </div>
        </div>

        <p className="mt-2.5 text-xs font-medium text-sys-muted">
          {completedToday
            ? 'Daily streak secured for today.'
            : streakAtRisk
              ? 'Complete 1 quest today to extend your streak.'
              : 'Complete any quest to start a daily streak.'}
        </p>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
            <span className="text-sys-heading">Experience</span>
            <span className="text-sys-muted">
              {xp} / {xpToNext} XP
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Experience progress"
            aria-valuenow={xp}
            aria-valuemin={0}
            aria-valuemax={xpToNext}
            className="h-3 w-full overflow-hidden rounded-full border border-sys-border/70 bg-sys-bg"
          >
            <div
              className="h-full bg-sys-accent shadow-[0_0_10px_#39b4ff] transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${xpPercent}%` }}
            />
          </div>
        </div>
      </SystemPanel>

      <SystemPanel title="Attributes" subtitle="HUNTER STATS">
        <div className="space-y-3">
          {statList.map((stat) => {
            const barPercent = stat.value > 0 ? Math.min(100, Math.max(8, stat.value * 5)) : 0;
            return (
              <div key={stat.key}>
                <div className="mb-1 flex items-center justify-between text-sm font-semibold">
                  <span className="uppercase tracking-wider text-sys-text">{stat.label}</span>
                  <span className="text-sys-heading">{stat.value}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full border border-sys-border/50 bg-sys-bg">
                  <div
                    className="h-full bg-sys-accent/85 transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${barPercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </SystemPanel>

      <SystemPanel title="Recent XP Gains" subtitle="SYSTEM LOG">
        {loading ? (
          <p className="py-2 text-sm text-sys-muted">Loading XP log...</p>
        ) : recentXpLogs.length === 0 ? (
          <p className="py-2 text-sm text-sys-muted">
            No XP gained yet. Complete a quest in the Quests tab to earn XP and stat points.
          </p>
        ) : (
          <ul className="divide-y divide-sys-border/40">
            {recentXpLogs.map((log) => (
              <li key={log.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-sys-text">
                    {log.questTitle || 'Completed Quest'}
                  </p>
                  <p className="text-xs text-sys-muted">
                    {log.questStat ? (
                      <span className="uppercase">{log.questStat}</span>
                    ) : (
                      <span>Archived</span>
                    )}
                    {log.questDifficulty && <span> · Rank {log.questDifficulty}</span>}
                    {log.createdAt && <span> · {formatLogTimestamp(log.createdAt)}</span>}
                  </p>
                </div>

                <span className="shrink-0 rounded-md border border-sys-accent/50 bg-sys-accent/15 px-2.5 py-1 text-xs font-bold tracking-wider text-sys-heading">
                  +{log.amount} XP
                </span>
              </li>
            ))}
          </ul>
        )}
      </SystemPanel>
    </div>
  );
}
