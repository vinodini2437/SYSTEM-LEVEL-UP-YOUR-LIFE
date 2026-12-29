import { useState } from 'react';
import {
  DIFFICULTY_XP,
  QUEST_DIFFICULTIES,
  QUEST_STATS,
  QUEST_TYPES,
} from '../constants/quests';

export default function SuggestedQuestCard({
  suggestion,
  onUpdate,
  onApprove,
  onReject,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => ({
    title: suggestion.title,
    description: suggestion.description || '',
    type: suggestion.type,
    difficulty: suggestion.difficulty,
    stat: suggestion.stat,
    dueDate: suggestion.dueDate || '',
  }));
  const [editError, setEditError] = useState('');

  const isBoss = suggestion.type === 'boss';
  const isSaving = suggestion.saveStatus === 'saving';
  const isSaved = suggestion.saveStatus === 'saved';
  const xpPreview = DIFFICULTY_XP[suggestion.difficulty] ?? suggestion.xpReward ?? 15;

  function startEdit() {
    setDraft({
      title: suggestion.title,
      description: suggestion.description || '',
      type: suggestion.type,
      difficulty: suggestion.difficulty,
      stat: suggestion.stat,
      dueDate: suggestion.dueDate || '',
    });
    setEditError('');
    setEditing(true);
  }

  function saveEdit(event) {
    event.preventDefault();
    const title = draft.title.trim();
    const description = draft.description.trim();

    if (!title || title.length > 120) {
      setEditError('Title must be between 1 and 120 characters.');
      return;
    }
    if (description.length > 500) {
      setEditError('Description must be at most 500 characters.');
      return;
    }

    onUpdate(suggestion.clientId, {
      title,
      description,
      type: draft.type,
      difficulty: draft.difficulty,
      stat: draft.stat,
      dueDate: draft.dueDate || null,
      xpReward: DIFFICULTY_XP[draft.difficulty] ?? 15,
    });
    setEditError('');
    setEditing(false);
  }

  return (
    <article
      className={[
        'system-panel p-4',
        isBoss
          ? 'border-sys-boss/75 shadow-[0_0_20px_rgba(255,157,176,0.16),inset_0_0_14px_rgba(255,157,176,0.08)]'
          : '',
        isSaved ? 'opacity-80' : '',
      ].join(' ')}
    >
      {editing ? (
        <form onSubmit={saveEdit} className="space-y-3" noValidate>
          {editError && (
            <div
              role="alert"
              className="rounded-lg border border-sys-boss/70 bg-sys-boss/10 px-3 py-2 text-xs font-medium text-sys-boss"
            >
              {editError}
            </div>
          )}

          <div>
            <label
              htmlFor={`ai-title-${suggestion.clientId}`}
              className="mb-1 block text-xs font-bold uppercase tracking-wider text-sys-heading"
            >
              Title
            </label>
            <input
              id={`ai-title-${suggestion.clientId}`}
              type="text"
              maxLength={120}
              value={draft.title}
              onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm text-sys-text focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={`ai-desc-${suggestion.clientId}`}
              className="mb-1 block text-xs font-bold uppercase tracking-wider text-sys-heading"
            >
              Description
            </label>
            <textarea
              id={`ai-desc-${suggestion.clientId}`}
              rows={2}
              maxLength={500}
              value={draft.description}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, description: e.target.value }))
              }
              className="w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 py-2 text-sm text-sys-text focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {QUEST_TYPES.map((item) => {
              const selected = draft.type === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, type: item.value }))}
                  className={[
                    'system-btn border px-2 text-xs uppercase',
                    selected
                      ? item.value === 'boss'
                        ? 'border-sys-boss bg-sys-boss/20 text-sys-boss'
                        : 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                      : 'border-sys-border/70 bg-sys-bg/70 text-sys-muted',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {QUEST_DIFFICULTIES.map((item) => {
              const selected = draft.difficulty === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, difficulty: item.value }))}
                  className={[
                    'system-btn border px-2 text-xs uppercase',
                    selected
                      ? 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                      : 'border-sys-border/70 bg-sys-bg/70 text-sys-muted',
                  ].join(' ')}
                >
                  {item.value} · {item.xp}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {QUEST_STATS.map((item) => {
              const selected = draft.stat === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, stat: item.value }))}
                  className={[
                    'system-btn border px-2 text-xs uppercase',
                    selected
                      ? 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                      : 'border-sys-border/70 bg-sys-bg/70 text-sys-muted',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div>
            <label
              htmlFor={`ai-due-${suggestion.clientId}`}
              className="mb-1 block text-xs font-bold uppercase tracking-wider text-sys-heading"
            >
              Due Date (Optional)
            </label>
            <input
              id={`ai-due-${suggestion.clientId}`}
              type="date"
              value={draft.dueDate || ''}
              onChange={(e) => setDraft((prev) => ({ ...prev, dueDate: e.target.value }))}
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm text-sys-text focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="system-btn border border-sys-border bg-sys-bg/80 px-3 text-xs uppercase text-sys-muted hover:text-sys-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="system-btn border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading hover:bg-sys-accent/30"
            >
              Apply Edits
            </button>
          </div>
        </form>
      ) : (
        <>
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
                {suggestion.type}
              </span>
              <span className="rounded-md border border-sys-gold/60 bg-sys-gold/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-sys-gold">
                Rank {suggestion.difficulty}
              </span>
              <span className="rounded-md border border-sys-border/70 bg-sys-bg/70 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-sys-muted">
                {suggestion.stat}
              </span>
            </div>

            <span className="text-sm font-bold tracking-wider text-sys-accent">
              +{xpPreview} XP
            </span>
          </div>

          <h3 className="mt-2.5 text-base font-bold leading-snug text-sys-text">
            {suggestion.title}
          </h3>
          {suggestion.description && (
            <p className="mt-1 text-sm leading-relaxed text-sys-muted">
              {suggestion.description}
            </p>
          )}
          {suggestion.dueDate && (
            <p className="mt-1.5 text-xs text-sys-muted">Due: {suggestion.dueDate}</p>
          )}

          {isSaved ? (
            <div className="mt-3 border-t border-sys-border/40 pt-3">
              <span className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] border border-sys-accent/60 bg-sys-accent/15 px-3 text-xs font-bold uppercase tracking-wider text-sys-heading">
                Approved & Saved to Quest Log
              </span>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2 border-t border-sys-border/40 pt-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => onApprove(suggestion)}
                className="system-btn flex-1 border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-text hover:bg-sys-accent/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? 'Saving...' : 'Approve'}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={startEdit}
                className="system-btn border border-sys-border bg-sys-bg/80 px-3.5 text-xs uppercase text-sys-heading hover:border-sys-accent disabled:opacity-60"
              >
                Edit
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => onReject(suggestion.clientId)}
                className="system-btn border border-sys-boss/60 bg-sys-boss/10 px-3.5 text-xs uppercase text-sys-boss hover:bg-sys-boss/20 disabled:opacity-60"
              >
                Reject
              </button>
            </div>
          )}
        </>
      )}
    </article>
  );
}
