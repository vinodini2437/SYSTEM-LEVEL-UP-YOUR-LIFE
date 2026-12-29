import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { generateQuestSuggestions } from '../api/ai';
import { extractErrorMessage } from '../api/client';
import { createQuest } from '../api/quests';
import SuggestedQuestCard from '../components/SuggestedQuestCard';
import SystemPanel from '../components/SystemPanel';
import { useAuth } from '../context/AuthContext';

const TIME_PRESETS = [15, 30, 60, 120];
const MAX_GOAL_LENGTH = 300;

export default function SystemPage() {
  const { user, logout } = useAuth();

  const [goal, setGoal] = useState('');
  const [availableMinutes, setAvailableMinutes] = useState('45');
  const [suggestions, setSuggestions] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const generatingLockRef = useRef(false);
  const savingIdsRef = useRef(new Set());
  const nextClientIdRef = useRef(1);

  async function handleGenerate(event) {
    event.preventDefault();
    if (generatingLockRef.current) return;

    setError('');
    setActionError('');

    const trimmedGoal = goal.trim();
    const minutes = Number(availableMinutes);

    if (trimmedGoal.length < 3 || trimmedGoal.length > MAX_GOAL_LENGTH) {
      setError(`Goal must be between 3 and ${MAX_GOAL_LENGTH} characters.`);
      return;
    }
    if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) {
      setError('Available time must be a whole number between 5 and 480 minutes.');
      return;
    }

    try {
      generatingLockRef.current = true;
      setGenerating(true);
      const data = await generateQuestSuggestions({
        goal: trimmedGoal,
        availableMinutes: minutes,
      });

      const items = (data?.suggestions || []).map((item) => {
        const clientId = `ai-${nextClientIdRef.current}`;
        nextClientIdRef.current += 1;
        return {
          ...item,
          clientId,
          dueDate: null,
          saveStatus: 'pending',
        };
      });
      setSuggestions(items);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to generate quest suggestions.'));
    } finally {
      generatingLockRef.current = false;
      setGenerating(false);
    }
  }

  function handleUpdateSuggestion(clientId, updatedFields) {
    setSuggestions((prev) =>
      prev.map((item) =>
        item.clientId === clientId ? { ...item, ...updatedFields } : item
      )
    );
  }

  async function handleApproveSuggestion(suggestion) {
    const id = suggestion.clientId;
    if (suggestion.saveStatus === 'saved' || savingIdsRef.current.has(id)) {
      return;
    }

    try {
      savingIdsRef.current.add(id);
      setActionError('');
      setSuggestions((prev) =>
        prev.map((item) =>
          item.clientId === id ? { ...item, saveStatus: 'saving' } : item
        )
      );

      await createQuest({
        title: suggestion.title,
        description: suggestion.description || '',
        type: suggestion.type,
        difficulty: suggestion.difficulty,
        stat: suggestion.stat,
        dueDate: suggestion.dueDate || null,
      });

      setSuggestions((prev) =>
        prev.map((item) =>
          item.clientId === id ? { ...item, saveStatus: 'saved' } : item
        )
      );
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to save approved quest.'));
      setSuggestions((prev) =>
        prev.map((item) =>
          item.clientId === id ? { ...item, saveStatus: 'pending' } : item
        )
      );
    } finally {
      savingIdsRef.current.delete(id);
    }
  }

  function handleRejectSuggestion(clientId) {
    if (savingIdsRef.current.has(clientId)) return;
    setActionError('');
    setSuggestions((prev) => prev.filter((item) => item.clientId !== clientId));
  }

  const savedCount = suggestions.filter((s) => s.saveStatus === 'saved').length;

  return (
    <div className="space-y-4">
      <SystemPanel
        title="System AI"
        subtitle="QUEST GENERATOR"
        badge={
          <span className="rounded-lg border border-sys-accent/60 bg-sys-accent/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sys-heading">
            Lvl {user?.level ?? 1}
          </span>
        }
      >
        <form onSubmit={handleGenerate} className="space-y-3.5" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-sys-boss/70 bg-sys-boss/10 px-3 py-2.5 text-sm font-medium text-sys-boss"
            >
              {error}
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor="ai-goal"
                className="text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
              >
                Your Goal
              </label>
              <span className="text-xs text-sys-muted">
                {goal.trim().length} / {MAX_GOAL_LENGTH}
              </span>
            </div>
            <textarea
              id="ai-goal"
              rows={3}
              maxLength={MAX_GOAL_LENGTH}
              required
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Prepare for my backend interview and stay active today"
              className="w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 py-2.5 text-sm text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ai-minutes"
              className="mb-1 block text-xs font-bold uppercase tracking-[0.12em] text-sys-heading"
            >
              Available Free Time (Minutes)
            </label>
            <input
              id="ai-minutes"
              type="number"
              min={5}
              max={480}
              step={5}
              required
              value={availableMinutes}
              onChange={(e) => setAvailableMinutes(e.target.value)}
              className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-base text-sys-text focus:border-sys-accent focus:outline-none"
            />
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {TIME_PRESETS.map((preset) => {
                const active = Number(availableMinutes) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAvailableMinutes(String(preset))}
                    className={[
                      'system-btn border px-2 text-xs uppercase',
                      active
                        ? 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                        : 'border-sys-border/60 bg-sys-bg/70 text-sys-muted hover:text-sys-text',
                    ].join(' ')}
                  >
                    {preset}m
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="system-btn w-full border border-sys-accent bg-sys-accent/20 px-4 text-sm uppercase text-sys-text shadow-[0_0_16px_rgba(57,180,255,0.22)] hover:bg-sys-accent/30 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating ? 'Consulting System AI...' : 'Generate Suggested Quests'}
          </button>
        </form>
      </SystemPanel>

      {actionError && (
        <div
          role="alert"
          className="rounded-[12px] border border-sys-boss/70 bg-sys-boss/10 px-4 py-3 text-sm font-medium text-sys-boss"
        >
          {actionError}
        </div>
      )}

      {generating ? (
        <SystemPanel title="Generating Quests">
          <p className="py-4 text-center text-sm font-medium text-sys-muted">
            Synthesizing tailored quests from your goal and time budget...
          </p>
        </SystemPanel>
      ) : suggestions.length === 0 ? (
        <SystemPanel title="Review Queue">
          <p className="text-sm leading-relaxed text-sys-muted">
            Enter a goal and your free time above to receive up to 5 quest suggestions. Nothing
            is saved until you review and approve each quest.
          </p>
        </SystemPanel>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-sys-heading">
              Suggested Quests ({suggestions.length})
            </h2>
            {savedCount > 0 && (
              <Link
                to="/quests"
                className="text-xs font-bold uppercase tracking-wider text-sys-accent hover:text-sys-heading"
              >
                View {savedCount} in Quests →
              </Link>
            )}
          </div>

          {suggestions.map((suggestion) => (
            <SuggestedQuestCard
              key={suggestion.clientId}
              suggestion={suggestion}
              onUpdate={handleUpdateSuggestion}
              onApprove={handleApproveSuggestion}
              onReject={handleRejectSuggestion}
            />
          ))}
        </div>
      )}

      <SystemPanel title="Account Session">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-sys-muted">Hunter</dt>
            <dd className="font-semibold text-sys-text">{user?.username}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-sys-muted">Email</dt>
            <dd className="font-semibold text-sys-text">{user?.email}</dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={logout}
          className="system-btn mt-4 w-full border border-sys-boss/70 bg-sys-boss/10 px-4 text-sm uppercase text-sys-boss hover:bg-sys-boss/20"
        >
          Sign Out
        </button>
      </SystemPanel>
    </div>
  );
}
