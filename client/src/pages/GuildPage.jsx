import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import {
  completeSharedQuest,
  createGuild,
  createSharedQuest,
  deleteSharedQuest,
  fetchMyGuilds,
  joinGuild,
  leaveGuild,
  updateSharedQuest,
} from '../api/guilds';
import ConfirmDialog from '../components/ConfirmDialog';
import LevelUpBanner from '../components/LevelUpBanner';
import SystemPanel from '../components/SystemPanel';
import {
  DIFFICULTY_XP,
  QUEST_DIFFICULTIES,
  QUEST_STATS,
} from '../constants/quests';
import { useAuth } from '../context/AuthContext';

const INITIAL_QUEST_FORM = {
  title: '',
  description: '',
  difficulty: 'D',
  stat: 'coding',
};

export default function GuildPage() {
  const { levelUpNotice, setUserData, triggerLevelUp, dismissLevelUp } = useAuth();
  const [guilds, setGuilds] = useState([]);
  const [selectedGuildId, setSelectedGuildId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const [guildName, setGuildName] = useState('');
  const [guildDesc, setGuildDesc] = useState('');
  const [inviteInput, setInviteInput] = useState('');
  const [submittingGuild, setSubmittingGuild] = useState(false);

  const [showQuestForm, setShowQuestForm] = useState(false);
  const [editingQuest, setEditingQuest] = useState(null);
  const [questForm, setQuestForm] = useState(INITIAL_QUEST_FORM);
  const [savingQuest, setSavingQuest] = useState(false);

  const [claimingId, setClaimingId] = useState(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deletingQuest, setDeletingQuest] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const loadGuilds = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const list = await fetchMyGuilds();
      setGuilds(list);
      setSelectedGuildId((prev) => {
        if (prev && list.some((g) => g.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load guilds.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGuilds();
  }, [loadGuilds]);

  const activeGuild = guilds.find((g) => g.id === selectedGuildId) || guilds[0] || null;

  async function handleCreateGuild(event) {
    event.preventDefault();
    setActionError('');
    const name = guildName.trim();
    if (name.length < 3 || name.length > 60) {
      setActionError('Guild name must be between 3 and 60 characters.');
      return;
    }

    try {
      setSubmittingGuild(true);
      const created = await createGuild({ name, description: guildDesc.trim() });
      setGuildName('');
      setGuildDesc('');
      setSelectedGuildId(created.id);
      await loadGuilds();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to create guild.'));
    } finally {
      setSubmittingGuild(false);
    }
  }

  async function handleJoinGuild(event) {
    event.preventDefault();
    setActionError('');
    const code = inviteInput.trim().toUpperCase();
    if (!code) {
      setActionError('Enter an invite code to join a guild.');
      return;
    }

    try {
      setSubmittingGuild(true);
      const joined = await joinGuild(code);
      setInviteInput('');
      setSelectedGuildId(joined.id);
      await loadGuilds();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to join guild.'));
    } finally {
      setSubmittingGuild(false);
    }
  }

  async function handleLeaveGuild() {
    if (!activeGuild) return;
    try {
      setActionError('');
      setLeaving(true);
      await leaveGuild(activeGuild.id);
      setConfirmLeave(false);
      await loadGuilds();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to leave guild.'));
      setConfirmLeave(false);
    } finally {
      setLeaving(false);
    }
  }

  function openNewSharedQuest() {
    setEditingQuest(null);
    setQuestForm(INITIAL_QUEST_FORM);
    setShowQuestForm(true);
  }

  function openEditSharedQuest(q) {
    setEditingQuest(q);
    setQuestForm({
      title: q.title,
      description: q.description || '',
      difficulty: q.difficulty,
      stat: q.stat,
    });
    setShowQuestForm(true);
  }

  async function handleSaveSharedQuest(event) {
    event.preventDefault();
    if (!activeGuild) return;
    setActionError('');
    const title = questForm.title.trim();
    if (!title) {
      setActionError('Shared quest title is required.');
      return;
    }

    try {
      setSavingQuest(true);
      const payload = {
        title,
        description: questForm.description.trim(),
        difficulty: questForm.difficulty,
        stat: questForm.stat,
      };
      if (editingQuest) {
        await updateSharedQuest(activeGuild.id, editingQuest.id, payload);
      } else {
        await createSharedQuest(activeGuild.id, payload);
      }
      setShowQuestForm(false);
      setEditingQuest(null);
      await loadGuilds();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to save shared quest.'));
    } finally {
      setSavingQuest(false);
    }
  }

  async function handleConfirmDeleteQuest() {
    if (!activeGuild || !deletingQuest) return;
    try {
      setActionError('');
      setDeleting(true);
      await deleteSharedQuest(activeGuild.id, deletingQuest.id);
      setDeletingQuest(null);
      await loadGuilds();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to delete shared quest.'));
      setDeletingQuest(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleClaimSharedQuest(q) {
    if (!activeGuild) return;
    try {
      setActionError('');
      setClaimingId(q.id);
      const result = await completeSharedQuest(activeGuild.id, q.id);
      if (result?.user) {
        setUserData(result.user);
      }
      if (result?.leveledUp && result?.user) {
        triggerLevelUp({
          fromLevel: result.previousLevel,
          toLevel: result.user.level,
          rank: result.user.rank,
          xpGained: result.xpLog?.amount ?? q.xpReward,
        });
      }
      await loadGuilds();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to complete shared quest.'));
    } finally {
      setClaimingId(null);
    }
  }

  async function copyInviteCode(code) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard may be unavailable
    }
  }

  return (
    <div className="space-y-4">
      {levelUpNotice && (
        <LevelUpBanner notice={levelUpNotice} onDismiss={dismissLevelUp} />
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-[12px] border border-sys-boss/70 bg-sys-boss/10 px-4 py-3 text-sm font-medium text-sys-boss"
        >
          {actionError}
        </div>
      )}

      {loading ? (
        <SystemPanel title="Guild Hall">
          <p className="py-4 text-center text-sm text-sys-muted">
            Loading guild membership...
          </p>
        </SystemPanel>
      ) : error ? (
        <SystemPanel title="Connection Error">
          <p className="text-sm text-sys-boss">{error}</p>
          <button
            type="button"
            onClick={loadGuilds}
            className="system-btn mt-3 w-full border border-sys-accent bg-sys-accent/20 px-4 text-sm uppercase text-sys-heading"
          >
            Retry
          </button>
        </SystemPanel>
      ) : (
        <>
          {activeGuild && (
            <>
              {guilds.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {guilds.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGuildId(g.id)}
                      className={[
                        'system-btn shrink-0 border px-3 text-xs uppercase',
                        g.id === activeGuild.id
                          ? 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                          : 'border-sys-border/60 bg-sys-panel text-sys-muted',
                      ].join(' ')}
                    >
                      {g.name}
                    </button>
                  ))}
                </div>
              )}

              <SystemPanel
                title={activeGuild.name}
                subtitle={`${activeGuild.memberCount} / ${activeGuild.maxMembers} MEMBERS`}
                badge={
                  <button
                    type="button"
                    onClick={() => copyInviteCode(activeGuild.inviteCode)}
                    className="system-btn border border-sys-gold/60 bg-sys-gold/10 px-3 text-xs uppercase text-sys-gold hover:bg-sys-gold/20"
                  >
                    {copiedCode ? 'Copied' : `Code: ${activeGuild.inviteCode}`}
                  </button>
                }
              >
                {activeGuild.description && (
                  <p className="mb-3 text-sm text-sys-muted">{activeGuild.description}</p>
                )}

                <ul className="space-y-1.5">
                  {activeGuild.members.map((member) => (
                    <li
                      key={member.userId}
                      className="flex items-center justify-between rounded-lg border border-sys-border/40 bg-sys-bg/60 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-sys-text">
                        {member.username}
                        {member.role === 'creator' && (
                          <span className="ml-1.5 text-sys-gold">(Leader)</span>
                        )}
                      </span>
                      <span className="text-sys-muted">
                        Lvl {member.level} ·{' '}
                        <span className="font-bold text-sys-gold">Rank {member.rank}</span>
                      </span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  className="system-btn mt-3 w-full border border-sys-boss/60 bg-sys-boss/10 px-3 text-xs uppercase text-sys-boss hover:bg-sys-boss/20"
                >
                  Leave Guild
                </button>
              </SystemPanel>

              <SystemPanel
                title="Shared Quests"
                subtitle="PRIVATE QUESTS STAY PRIVATE"
                badge={
                  activeGuild.isCreator ? (
                    <button
                      type="button"
                      onClick={openNewSharedQuest}
                      className="system-btn border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading hover:bg-sys-accent/30"
                    >
                      + Add Shared
                    </button>
                  ) : null
                }
              >
                {showQuestForm && activeGuild.isCreator && (
                  <form
                    onSubmit={handleSaveSharedQuest}
                    className="mb-4 space-y-2.5 rounded-lg border border-sys-border/70 bg-sys-bg/70 p-3"
                    noValidate
                  >
                    <input
                      type="text"
                      aria-label="Shared quest title"
                      maxLength={120}
                      value={questForm.title}
                      onChange={(e) =>
                        setQuestForm((p) => ({ ...p, title: e.target.value }))
                      }
                      placeholder="Shared raid goal"
                      className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg px-3 text-sm text-sys-text focus:border-sys-accent focus:outline-none"
                    />
                    <textarea
                      rows={2}
                      aria-label="Shared quest description"
                      maxLength={500}
                      value={questForm.description}
                      onChange={(e) =>
                        setQuestForm((p) => ({ ...p, description: e.target.value }))
                      }
                      placeholder="Optional instructions..."
                      className="w-full rounded-[10px] border border-sys-border bg-sys-bg px-3 py-2 text-sm text-sys-text focus:border-sys-accent focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label="Shared quest difficulty"
                        value={questForm.difficulty}
                        onChange={(e) =>
                          setQuestForm((p) => ({ ...p, difficulty: e.target.value }))
                        }
                        className="min-h-[44px] rounded-[10px] border border-sys-border bg-sys-bg px-2.5 text-xs text-sys-text"
                      >
                        {QUEST_DIFFICULTIES.map((d) => (
                          <option key={d.value} value={d.value}>
                            Rank {d.value} ({d.xp} XP)
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Shared quest stat"
                        value={questForm.stat}
                        onChange={(e) =>
                          setQuestForm((p) => ({ ...p, stat: e.target.value }))
                        }
                        className="min-h-[44px] rounded-[10px] border border-sys-border bg-sys-bg px-2.5 text-xs text-sys-text"
                      >
                        {QUEST_STATS.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setShowQuestForm(false)}
                        className="system-btn border border-sys-border bg-sys-bg px-3 text-xs uppercase text-sys-muted"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingQuest}
                        className="system-btn border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading"
                      >
                        {savingQuest ? 'Saving...' : editingQuest ? 'Update' : 'Post Quest'}
                      </button>
                    </div>
                  </form>
                )}

                {activeGuild.sharedQuests.length === 0 ? (
                  <p className="text-sm text-sys-muted">
                    No shared guild quests yet.
                    {activeGuild.isCreator
                      ? ' Post one above for your guild members.'
                      : ' Wait for the guild leader to post a shared quest.'}
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {activeGuild.sharedQuests.map((sq) => (
                      <li
                        key={sq.id}
                        className="rounded-lg border border-sys-border/60 bg-sys-bg/70 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase">
                            <span className="rounded border border-sys-gold/60 bg-sys-gold/10 px-2 py-0.5 text-sys-gold">
                              Rank {sq.difficulty}
                            </span>
                            <span className="rounded border border-sys-border/60 px-2 py-0.5 text-sys-muted">
                              {sq.stat}
                            </span>
                          </div>
                          <span className="text-xs font-bold text-sys-accent">
                            +{DIFFICULTY_XP[sq.difficulty] ?? sq.xpReward} XP
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-bold text-sys-text">{sq.title}</p>
                        {sq.description && (
                          <p className="mt-1 text-xs text-sys-muted">{sq.description}</p>
                        )}
                        <p className="mt-1.5 text-[11px] text-sys-muted">
                          Claimed by {sq.claimCount} member{sq.claimCount === 1 ? '' : 's'}
                        </p>

                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {sq.claimedByMe ? (
                            <span className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[10px] border border-sys-accent/60 bg-sys-accent/15 px-3 text-xs font-bold uppercase tracking-wider text-sys-heading">
                              Reward Claimed
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={claimingId === sq.id}
                              onClick={() => handleClaimSharedQuest(sq)}
                              className="system-btn flex-1 border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-text hover:bg-sys-accent/30 disabled:opacity-60"
                            >
                              {claimingId === sq.id ? 'Claiming...' : 'Complete'}
                            </button>
                          )}

                          {activeGuild.isCreator && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditSharedQuest(sq)}
                                className="system-btn border border-sys-border bg-sys-bg px-3 text-xs uppercase text-sys-heading"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingQuest(sq)}
                                className="system-btn border border-sys-boss/60 bg-sys-boss/10 px-3 text-xs uppercase text-sys-boss"
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </SystemPanel>
            </>
          )}

          <SystemPanel title="Join Guild" subtitle="ENTER INVITE CODE">
            <form onSubmit={handleJoinGuild} className="flex gap-2" noValidate>
              <input
                type="text"
                aria-label="Guild invite code"
                maxLength={16}
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
                placeholder="ABC12345"
                className="min-h-[44px] flex-1 rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm uppercase tracking-widest text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingGuild}
                className="system-btn shrink-0 border border-sys-accent bg-sys-accent/20 px-4 text-xs uppercase text-sys-heading hover:bg-sys-accent/30 disabled:opacity-60"
              >
                Join
              </button>
            </form>
          </SystemPanel>

          <SystemPanel title="Create Guild" subtitle="UP TO 10 HUNTERS">
            <form onSubmit={handleCreateGuild} className="space-y-2.5" noValidate>
              <input
                type="text"
                aria-label="Guild name"
                maxLength={60}
                value={guildName}
                onChange={(e) => setGuildName(e.target.value)}
                placeholder="Shadow Coders"
                className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
              />
              <input
                type="text"
                aria-label="Guild description"
                maxLength={240}
                value={guildDesc}
                onChange={(e) => setGuildDesc(e.target.value)}
                placeholder="Daily study & workout squad (optional)"
                className="min-h-[44px] w-full rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingGuild}
                className="system-btn w-full border border-sys-gold/70 bg-sys-gold/15 px-3 text-xs uppercase text-sys-gold hover:bg-sys-gold/25 disabled:opacity-60"
              >
                {submittingGuild ? 'Creating...' : '+ Create Guild'}
              </button>
            </form>
          </SystemPanel>
        </>
      )}

      <ConfirmDialog
        open={confirmLeave}
        title="Leave Guild"
        message={
          activeGuild ? `Leave "${activeGuild.name}"?` : 'Leave this guild?'
        }
        confirmLabel="Leave"
        loading={leaving}
        onCancel={() => setConfirmLeave(false)}
        onConfirm={handleLeaveGuild}
      />

      <ConfirmDialog
        open={Boolean(deletingQuest)}
        title="Delete Shared Quest"
        message={
          deletingQuest ? `Delete shared quest "${deletingQuest.title}"?` : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setDeletingQuest(null)}
        onConfirm={handleConfirmDeleteQuest}
      />
    </div>
  );
}
