import SystemPanel from '../components/SystemPanel';

export default function QuestsPage() {
  return (
    <div className="space-y-4">
      <SystemPanel
        title="Quest Log"
        subtitle="DAILY • MAIN • BOSS"
        badge={
          <span className="rounded-lg border border-sys-boss/60 bg-sys-boss/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sys-boss">
            Phase 2
          </span>
        }
      >
        <p className="text-sm leading-relaxed text-sys-muted">
          No quests yet. Quest creation, editing, deletion, and completion rewards for Daily, Main,
          and <span className="font-semibold text-sys-boss">Boss</span> quests will be built in
          Phase 2.
        </p>
      </SystemPanel>
    </div>
  );
}
