import { useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import {
  DIFFICULTY_XP,
  QUEST_DIFFICULTIES,
  QUEST_STATS,
  QUEST_TYPES,
  SKILL_TREE,
} from '../constants/quests';
import { useAuth } from '../context/AuthContext';

const INITIAL_FORM = {
  title: '',
  description: '',
  type: 'daily',
  difficulty: 'E',
  stat: 'coding',
  skill: '',
  dueDate: '',
};

function toDateInputValue(isoDate) {
  if (!isoDate) return '';
  return String(isoDate).slice(0, 10);
}

export default function QuestFormModal({ open, initialQuest = null, onClose, onSubmit }) {
  const { user } = useAuth();
  const unlockedSkills = user?.unlockedSkills || ['JavaScript'];
  const isEditing = Boolean(initialQuest);
  const [form, setForm] = useState(INITIAL_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialQuest) {
      setForm({
        title: initialQuest.title || '',
        description: initialQuest.description || '',
        type: initialQuest.type || 'daily',
        difficulty: initialQuest.difficulty || 'E',
        stat: initialQuest.stat || 'coding',
        skill: initialQuest.skill || '',
        dueDate: toDateInputValue(initialQuest.dueDate),
      });
    } else {
      setForm(INITIAL_FORM);
    }
  }, [open, initialQuest]);

  useEffect(() => {
    if (!open) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const previewXp = DIFFICULTY_XP[form.difficulty] ?? 15;

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const title = form.title.trim();
    const description = form.description.trim();

    if (!title) {
      setError('Quest title is required.');
      return;
    }
    if (title.length > 120) {
      setError('Quest title must be at most 120 characters.');
      return;
    }
    if (description.length > 500) {
      setError('Description must be at most 500 characters.');
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit({
        title,
        description,
        type: form.type,
        difficulty: form.difficulty,
        stat: form.stat,
        skill: form.skill || null,
        dueDate: form.dueDate ? form.dueDate : null,
      });
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to save quest.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quest-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-3 py-4 backdrop-blur-xs"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="system-panel max-h-[90dvh] w-full max-w-[374px] overflow-y-auto p-4 sm:max-w-[424px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between border-b border-sys-border/50 pb-2.5">
          <h2
            id="quest-form-title"
            className="text-base font-bold uppercase tracking-[0.14em] text-sys-heading"
          >
            {isEditing ? 'Edit Quest' : 'New Quest'}
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="system-btn border border-sys-border/70 bg-sys-bg/70 px-3 text-xs uppercase text-sys-muted hover:border-sys-accent hover:text-sys-text"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-sys-boss/70 bg-sys-boss/10 px-3 py-2.5 text-sm font-medium text-sys-boss"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="quest-title"
              className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Title
            </label>
            <input
              id="quest-title"
              type="text"
              maxLength={120}
              required
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="Complete 2 algorithm problems"
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-base text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="quest-description"
              className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Description (Optional)
            </label>
            <textarea
              id="quest-description"
              rows={2}
              maxLength={500}
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Notes or clear conditions..."
              className="w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 py-2.5 text-sm text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading">
              Quest Type
            </span>
            <div className="grid grid-cols-3 gap-2">
              {QUEST_TYPES.map((item) => {
                const selected = form.type === item.value;
                const isBoss = item.value === 'boss';
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => updateField('type', item.value)}
                    className={[
                      'system-btn border px-2 text-xs uppercase',
                      selected
                        ? isBoss
                          ? 'border-sys-boss bg-sys-boss/20 text-sys-boss'
                          : 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                        : 'border-sys-border/70 bg-sys-bg/70 text-sys-muted hover:text-sys-text',
                    ].join(' ')}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-sys-heading">
                Difficulty
              </span>
              <span className="text-xs font-semibold text-sys-gold">
                Reward: +{previewXp} XP
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {QUEST_DIFFICULTIES.map((item) => {
                const selected = form.difficulty === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => updateField('difficulty', item.value)}
                    className={[
                      'system-btn border px-2 text-xs uppercase',
                      selected
                        ? 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                        : 'border-sys-border/70 bg-sys-bg/70 text-sys-muted hover:text-sys-text',
                    ].join(' ')}
                  >
                    {item.value} · {item.xp} XP
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading">
              Target Stat
            </span>
            <div className="grid grid-cols-2 gap-2">
              {QUEST_STATS.map((item) => {
                const selected = form.stat === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => updateField('stat', item.value)}
                    className={[
                      'system-btn border px-2 text-xs uppercase',
                      selected
                        ? 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                        : 'border-sys-border/70 bg-sys-bg/70 text-sys-muted hover:text-sys-text',
                    ].join(' ')}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="quest-skill"
              className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Skill Tag (Optional)
            </label>
            <select
              id="quest-skill"
              value={form.skill}
              onChange={(e) => updateField('skill', e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm text-sys-text focus:border-sys-accent focus:outline-none"
            >
              <option value="">None</option>
              {SKILL_TREE.map((skillName) => {
                const isUnlocked = unlockedSkills.includes(skillName);
                return (
                  <option key={skillName} value={skillName} disabled={!isUnlocked}>
                    {skillName}
                    {isUnlocked ? '' : ' (Locked)'}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label
              htmlFor="quest-due-date"
              className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Due Date (Optional)
            </label>
            <input
              id="quest-due-date"
              type="date"
              value={form.dueDate}
              onChange={(e) => updateField('dueDate', e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm text-sys-text focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="system-btn border border-sys-border bg-sys-bg/80 px-3 text-sm uppercase text-sys-muted hover:border-sys-accent hover:text-sys-text"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="system-btn border border-sys-accent bg-sys-accent/20 px-3 text-sm uppercase text-sys-text shadow-[0_0_14px_rgba(57,180,255,0.2)] hover:bg-sys-accent/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Quest'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
