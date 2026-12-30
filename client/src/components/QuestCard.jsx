function formatShortDate(dateValue) {
  if (!dateValue) return null;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function QuestCard({
  quest,
  completing = false,
  striking = false,
  onComplete,
  onStrike,
  onEdit,
  onDelete,
}) {
  const isBoss = quest.type === 'boss';
  const isDone = quest.status === 'done';
  const dueLabel = formatShortDate(quest.dueDate);
  const completedLabel = formatShortDate(quest.completedAt);
  const bossMaxHp = isBoss ? quest.bossMaxHp ?? 100 : null;
  const bossCurrentHp = isBoss ? (isDone ? 0 : quest.bossCurrentHp ?? bossMaxHp) : null;
  const bossHpPercent = isBoss
    ? Math.max(0, Math.min(100, Math.round((bossCurrentHp / bossMaxHp) * 100)))
    : 0;

  return (
    <article
      className={[
        'system-panel p-4 transition-opacity',
        isBoss
          ? 'border-sys-boss/75 shadow-[0_0_20px_rgba(255,157,176,0.16),inset_0_0_14px_rgba(255,157,176,0.08)]'
          : '',
        isDone ? 'opacity-80' : '',
      ].join(' ')}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={[
              'rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider',
              isBoss
                ? 'border-sys-boss/70 bg-sys-boss/15 text-sys-boss'
                : 'border-sys-border bg-sys-bg/80 text-sys-heading',
            ].join(' ')}
          >
            {quest.type}
          </span>
          <span className="rounded-md border border-sys-gold/60 bg-sys-gold/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sys-gold">
            Rank {quest.difficulty}
          </span>
          <span className="rounded-md border border-sys-border/70 bg-sys-bg/70 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sys-muted">
            {quest.stat}
          </span>
          {quest.type === 'daily' && !quest.isRecovery && (
            <span className="rounded-md border border-sys-accent/40 bg-sys-accent/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sys-heading">
              Repeats Daily
            </span>
          )}
          {quest.isRecovery && (
            <span className="rounded-md border border-sys-gold/60 bg-sys-gold/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sys-gold">
              Recovery
            </span>
          )}
          {quest.skill && (
            <span className="rounded-md border border-sys-accent/60 bg-sys-accent/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sys-heading">
              {quest.skill}
            </span>
          )}
        </div>

        <span className="text-sm font-bold tracking-wider text-sys-accent">
          +{quest.xpReward} XP
        </span>
      </div>

      <div className="mt-2.5">
        <div className="flex items-start justify-between gap-2">
          <h3
            className={[
              'text-base font-bold leading-snug',
              isDone ? 'text-sys-muted line-through' : 'text-sys-text',
            ].join(' ')}
          >
            {quest.title}
          </h3>
          {isDone && (
            <span className="shrink-0 rounded-md border border-sys-accent/60 bg-sys-accent/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sys-heading">
              Done
            </span>
          )}
        </div>

        {quest.description && (
          <p className="mt-1 text-sm leading-relaxed text-sys-muted">{quest.description}</p>
        )}
      </div>

      {(dueLabel || completedLabel) && (
        <div className="mt-2.5 flex flex-wrap gap-3 text-xs font-medium text-sys-muted">
          {dueLabel && <span>Due: {dueLabel}</span>}
          {isDone && completedLabel && <span>Completed: {completedLabel}</span>}
        </div>
      )}

      {isBoss && (
        <div className="mt-3 rounded-lg border border-sys-boss/40 bg-sys-bg/70 p-2.5">
          <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
            <span className="text-sys-boss">
              {isDone ? 'Boss Defeated' : 'Boss Battle HP'}
            </span>
            <span className="text-sys-text">
              {bossCurrentHp} / {bossMaxHp} HP
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Boss HP"
            aria-valuenow={bossCurrentHp}
            aria-valuemin={0}
            aria-valuemax={bossMaxHp}
            className="h-2.5 w-full overflow-hidden rounded-full border border-sys-boss/50 bg-sys-bg"
          >
            <div
              className="h-full bg-sys-boss shadow-[0_0_8px_#ff9db0] transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${bossHpPercent}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2 border-t border-sys-border/40 pt-3">
        {!isDone && isBoss && onStrike && (
          <button
            type="button"
            disabled={striking || completing}
            onClick={() => onStrike(quest)}
            className="system-btn flex-1 border border-sys-boss bg-sys-boss/20 px-3 text-xs uppercase text-sys-boss hover:bg-sys-boss/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {striking ? 'Striking...' : 'Strike (-25 HP)'}
          </button>
        )}
        {!isDone && (
          <button
            type="button"
            disabled={completing || striking}
            onClick={() => onComplete(quest)}
            className="system-btn flex-1 border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-text hover:bg-sys-accent/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {completing ? 'Completing...' : 'Complete'}
          </button>
        )}
        <button
          type="button"
          onClick={() => onEdit(quest)}
          className="system-btn border border-sys-border bg-sys-bg/80 px-3.5 text-xs uppercase text-sys-heading hover:border-sys-accent"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(quest)}
          className="system-btn border border-sys-boss/60 bg-sys-boss/10 px-3.5 text-xs uppercase text-sys-boss hover:bg-sys-boss/20"
        >
          Delete
        </button>
      </div>
    </article>
  );
}
