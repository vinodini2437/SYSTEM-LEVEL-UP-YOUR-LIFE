export default function LevelUpBanner({ notice, onDismiss }) {
  if (!notice) return null;

  return (
    <section
      role="status"
      aria-live="polite"
      className="system-panel system-levelup-card border-sys-gold/80 bg-sys-panel p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-sys-gold">
            System Notification
          </p>
          <h2 className="mt-0.5 text-xl font-bold uppercase tracking-[0.14em] text-sys-heading">
            Level Up!
          </h2>
          <p className="mt-1 text-sm font-medium text-sys-text">
            Level <span className="font-bold text-sys-muted">{notice.fromLevel}</span> →{' '}
            <span className="font-bold text-sys-gold">{notice.toLevel}</span>
            <span className="mx-2 text-sys-border">|</span>
            Rank <span className="font-bold text-sys-gold">{notice.rank}</span>
            <span className="mx-2 text-sys-border">|</span>
            <span className="font-bold text-sys-accent">+{notice.xpGained} XP</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="system-btn shrink-0 border border-sys-gold/60 bg-sys-gold/10 px-3 text-xs uppercase text-sys-gold hover:bg-sys-gold/20"
        >
          Dismiss
        </button>
      </div>
    </section>
  );
}
