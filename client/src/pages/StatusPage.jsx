import SystemPanel from '../components/SystemPanel';
import { useAuth } from '../context/AuthContext';

export default function StatusPage() {
  const { user } = useAuth();

  const level = user?.level ?? 1;
  const xp = user?.xp ?? 0;
  const xpToNext = user?.xpToNextLevel ?? level * 100;
  const xpPercent = Math.min(100, Math.round((xp / xpToNext) * 100));
  const streak = user?.streak?.current ?? 0;

  const statList = [
    { key: 'coding', label: 'Coding', value: user?.stats?.coding ?? 0 },
    { key: 'knowledge', label: 'Knowledge', value: user?.stats?.knowledge ?? 0 },
    { key: 'fitness', label: 'Fitness', value: user?.stats?.fitness ?? 0 },
    { key: 'discipline', label: 'Discipline', value: user?.stats?.discipline ?? 0 },
  ];

  return (
    <div className="space-y-4">
      <SystemPanel
        title="Status Window"
        subtitle="LIVE DATABASE PROFILE"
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

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
            <span className="text-sys-heading">Experience</span>
            <span className="text-sys-muted">
              {xp} / {xpToNext} XP
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full border border-sys-border/70 bg-sys-bg">
            <div
              className="h-full bg-sys-accent shadow-[0_0_10px_#39b4ff] transition-all"
              style={{ width: `${xpPercent}%` }}
            />
          </div>
        </div>
      </SystemPanel>

      <SystemPanel title="Attributes" subtitle="HUNTER STATS">
        <div className="space-y-3">
          {statList.map((stat) => (
            <div key={stat.key}>
              <div className="mb-1 flex items-center justify-between text-sm font-semibold">
                <span className="uppercase tracking-wider text-sys-text">{stat.label}</span>
                <span className="text-sys-heading">{stat.value}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full border border-sys-border/50 bg-sys-bg">
                <div
                  className="h-full bg-sys-accent/80"
                  style={{ width: `${Math.min(100, stat.value)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </SystemPanel>

      <SystemPanel title="Phase 1 Active">
        <p className="text-sm text-sys-muted">
          Signed in as <span className="font-semibold text-sys-text">{user?.email}</span>.
          Quest XP progression and automated level-up calculations will activate in Phases 2 and 3.
        </p>
      </SystemPanel>
    </div>
  );
}
