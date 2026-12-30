import SystemPanel from './SystemPanel';
import { SKILL_TREE, SKILL_UNLOCK_THRESHOLD } from '../constants/quests';

export default function SkillTreePanel({ skillTree }) {
  const nodes =
    skillTree && skillTree.length > 0
      ? skillTree
      : SKILL_TREE.map((skill, idx) => ({
          skill,
          order: idx + 1,
          completedCount: 0,
          requiredForNext: SKILL_UNLOCK_THRESHOLD,
          unlocked: idx === 0,
          mastered: false,
        }));

  return (
    <SystemPanel title="Skill Tree" subtitle="5 QUESTS UNLOCK NEXT">
      <div className="space-y-3">
        {nodes.map((node, index) => {
          const progressPct = Math.min(
            100,
            Math.round((node.completedCount / node.requiredForNext) * 100)
          );
          return (
            <div
              key={node.skill}
              className={[
                'rounded-lg border p-3',
                node.unlocked
                  ? 'border-sys-border/70 bg-sys-bg/70'
                  : 'border-sys-border/30 bg-sys-bg/40 opacity-65',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-sys-muted">0{index + 1}</span>
                  <span className="text-sm font-bold uppercase tracking-wider text-sys-heading">
                    {node.skill}
                  </span>
                </div>
                <span
                  className={[
                    'rounded-md border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider',
                    node.mastered
                      ? 'border-sys-gold/70 bg-sys-gold/10 text-sys-gold'
                      : node.unlocked
                        ? 'border-sys-accent/60 bg-sys-accent/15 text-sys-heading'
                        : 'border-sys-border/50 bg-sys-bg text-sys-muted',
                  ].join(' ')}
                >
                  {node.mastered
                    ? 'Mastered'
                    : node.unlocked
                      ? `${node.completedCount} / ${node.requiredForNext}`
                      : 'Locked'}
                </span>
              </div>

              <div className="mt-2 h-2 w-full overflow-hidden rounded-full border border-sys-border/40 bg-sys-bg">
                <div
                  className={
                    node.mastered
                      ? 'h-full bg-sys-gold'
                      : 'h-full bg-sys-accent/85 transition-[width] duration-300 motion-reduce:transition-none'
                  }
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </SystemPanel>
  );
}
