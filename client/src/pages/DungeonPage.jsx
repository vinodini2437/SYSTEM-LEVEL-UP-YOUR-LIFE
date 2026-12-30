import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import {
  cancelFocusSession,
  completeFocusSession,
  fetchActiveFocus,
  startFocusSession,
} from '../api/focus';
import LevelUpBanner from '../components/LevelUpBanner';
import SystemPanel from '../components/SystemPanel';
import { useAuth } from '../context/AuthContext';

function formatCountdown(msRemaining) {
  const totalSeconds = Math.max(0, Math.ceil(msRemaining / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${minutes}:${seconds}`;
}

export default function DungeonPage() {
  const { levelUpNotice, setUserData, triggerLevelUp, dismissLevelUp } = useAuth();
  const [activeSession, setActiveSession] = useState(null);
  const [dailyEarned, setDailyEarned] = useState(0);
  const [dailyCap, setDailyCap] = useState(100);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [remainingMs, setRemainingMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const syncFromPayload = useCallback((data) => {
    setActiveSession(data.activeSession || null);
    setDailyEarned(data.dailyFocusXpEarned ?? 0);
    setDailyCap(data.dailyFocusXpCap ?? 100);
    if (data.serverNow) {
      const serverMs = new Date(data.serverNow).getTime();
      if (!Number.isNaN(serverMs)) {
        setServerOffsetMs(serverMs - Date.now());
      }
    }
  }, []);

  const loadActive = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await fetchActiveFocus();
      syncFromPayload(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load Focus Dungeon state.'));
    } finally {
      setLoading(false);
    }
  }, [syncFromPayload]);

  useEffect(() => {
    loadActive();
  }, [loadActive]);

  useEffect(() => {
    if (!activeSession?.endsAt) {
      setRemainingMs(0);
      return undefined;
    }

    const endMs = new Date(activeSession.endsAt).getTime();
    function tick() {
      const estimatedServerNow = Date.now() + serverOffsetMs;
      setRemainingMs(Math.max(0, endMs - estimatedServerNow));
    }

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [activeSession, serverOffsetMs]);

  async function handleStart(minutes) {
    try {
      setActionError('');
      setSubmitting(true);
      const data = await startFocusSession(minutes);
      syncFromPayload(data);
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to start Focus Dungeon.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete() {
    try {
      setActionError('');
      setSubmitting(true);
      const result = await completeFocusSession();
      if (result?.user) {
        setUserData(result.user);
      }
      if (result?.leveledUp && result?.user) {
        triggerLevelUp({
          fromLevel: result.previousLevel,
          toLevel: result.user.level,
          rank: result.user.rank,
          xpGained: result.xpAwarded ?? 0,
        });
      }
      setActiveSession(null);
      setDailyEarned(result.dailyFocusXpEarned ?? dailyEarned);
      setDailyCap(result.dailyFocusXpCap ?? dailyCap);
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to complete Focus Dungeon.'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel() {
    try {
      setActionError('');
      setSubmitting(true);
      await cancelFocusSession();
      setActiveSession(null);
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to abandon session.'));
    } finally {
      setSubmitting(false);
    }
  }

  const capReached = dailyEarned >= dailyCap;
  const dailyPct = Math.min(100, Math.round((dailyEarned / dailyCap) * 100));
  const timerReady = Boolean(activeSession) && remainingMs <= 0;

  return (
    <div className="space-y-4">
      {levelUpNotice && (
        <LevelUpBanner notice={levelUpNotice} onDismiss={dismissLevelUp} />
      )}

      <SystemPanel
        title="Focus Dungeon"
        subtitle="SERVER-VERIFIED DEEP WORK"
        badge={
          <span className="rounded-lg border border-sys-accent/60 bg-sys-accent/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sys-heading">
            {dailyEarned} / {dailyCap} XP
          </span>
        }
      >
        <div className="mb-1 flex items-center justify-between text-xs font-semibold uppercase tracking-wider">
          <span className="text-sys-muted">Daily Dungeon Cap</span>
          <span className="text-sys-heading">{dailyPct}%</span>
        </div>
        <div className="h-2.5 w-full overflow-hidden rounded-full border border-sys-border/60 bg-sys-bg">
          <div
            className="h-full bg-sys-accent transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${dailyPct}%` }}
          />
        </div>
      </SystemPanel>

      {actionError && (
        <div
          role="alert"
          className="rounded-[12px] border border-sys-boss/70 bg-sys-boss/10 px-4 py-3 text-sm font-medium text-sys-boss"
        >
          {actionError}
        </div>
      )}

      {loading ? (
        <SystemPanel title="Dungeon Gate">
          <p className="py-4 text-center text-sm text-sys-muted">
            Checking active dungeon session...
          </p>
        </SystemPanel>
      ) : error ? (
        <SystemPanel title="Connection Error">
          <p className="text-sm text-sys-boss">{error}</p>
          <button
            type="button"
            onClick={loadActive}
            className="system-btn mt-3 w-full border border-sys-accent bg-sys-accent/20 px-4 text-sm uppercase text-sys-heading"
          >
            Retry
          </button>
        </SystemPanel>
      ) : activeSession ? (
        <SystemPanel
          title="Dungeon In Progress"
          subtitle={`${activeSession.durationMinutes} MINUTE CLEAR`}
        >
          <div className="rounded-xl border border-sys-accent/50 bg-sys-bg/80 px-4 py-6 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-sys-muted">
              Time Remaining
            </p>
            <p className="mt-2 text-5xl font-bold tracking-[0.12em] text-sys-heading">
              {formatCountdown(remainingMs)}
            </p>
            <p className="mt-2 text-xs text-sys-muted">
              Session is saved on the server and survives page refresh.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={!timerReady || submitting}
              onClick={handleComplete}
              className="system-btn border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading hover:bg-sys-accent/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? 'Verifying...'
                : timerReady
                  ? `Claim +${activeSession.durationMinutes} XP`
                  : 'Timer Active'}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleCancel}
              className="system-btn border border-sys-boss/60 bg-sys-boss/10 px-3 text-xs uppercase text-sys-boss hover:bg-sys-boss/20 disabled:opacity-60"
            >
              Abandon
            </button>
          </div>
        </SystemPanel>
      ) : (
        <SystemPanel title="Enter Dungeon" subtitle="ONE ACTIVE SESSION AT A TIME">
          {capReached ? (
            <p className="text-sm text-sys-gold">
              You have reached today&apos;s {dailyCap} XP Focus Dungeon limit. Come back tomorrow
              or complete Quests for more XP.
            </p>
          ) : (
            <>
              <p className="text-sm leading-relaxed text-sys-muted">
                Choose a focus block. The server records your start time and verifies elapsed
                time before awarding XP (up to {dailyCap} XP/day).
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleStart(25)}
                  className="system-btn border border-sys-accent bg-sys-accent/20 px-3 text-sm uppercase text-sys-heading hover:bg-sys-accent/30 disabled:opacity-60"
                >
                  25 Min · +25 XP
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleStart(50)}
                  className="system-btn border border-sys-gold/70 bg-sys-gold/15 px-3 text-sm uppercase text-sys-gold hover:bg-sys-gold/25 disabled:opacity-60"
                >
                  50 Min · +50 XP
                </button>
              </div>
            </>
          )}
        </SystemPanel>
      )}
    </div>
  );
}
