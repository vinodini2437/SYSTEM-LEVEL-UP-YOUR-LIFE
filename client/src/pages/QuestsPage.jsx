import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import {
  completeQuest,
  createQuest,
  deleteQuest,
  fetchQuests,
  strikeBossQuest,
  updateQuest,
} from '../api/quests';
import ConfirmDialog from '../components/ConfirmDialog';
import LevelUpBanner from '../components/LevelUpBanner';
import QuestCard from '../components/QuestCard';
import QuestFormModal from '../components/QuestFormModal';
import SystemPanel from '../components/SystemPanel';
import { QUEST_STATUSES, QUEST_TYPES } from '../constants/quests';
import { useAuth } from '../context/AuthContext';

const TYPE_FILTERS = [{ value: 'all', label: 'All' }, ...QUEST_TYPES];
const STATUS_FILTERS = [{ value: 'all', label: 'All' }, ...QUEST_STATUSES];

export default function QuestsPage() {
  const { levelUpNotice, setUserData, triggerLevelUp, dismissLevelUp } = useAuth();
  const [quests, setQuests] = useState([]);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingQuest, setEditingQuest] = useState(null);
  const [deletingQuest, setDeletingQuest] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [completingId, setCompletingId] = useState(null);
  const [strikingId, setStrikingId] = useState(null);

  const loadQuests = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const list = await fetchQuests({ type: typeFilter, status: statusFilter });
      setQuests(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load quests.'));
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    loadQuests();
  }, [loadQuests]);

  function openCreateModal() {
    setActionError('');
    setEditingQuest(null);
    setFormOpen(true);
  }

  function openEditModal(quest) {
    setActionError('');
    setEditingQuest(quest);
    setFormOpen(true);
  }

  async function handleSaveQuest(payload) {
    setActionError('');
    if (editingQuest) {
      await updateQuest(editingQuest.id, payload);
    } else {
      await createQuest(payload);
    }
    await loadQuests();
  }

  async function handleCompleteQuest(quest) {
    try {
      setActionError('');
      setCompletingId(quest.id);
      const result = await completeQuest(quest.id);
      if (result?.user) {
        setUserData(result.user);
      }
      if (result?.leveledUp && result?.user) {
        triggerLevelUp({
          fromLevel: result.previousLevel,
          toLevel: result.user.level,
          rank: result.user.rank,
          xpGained: result.xpLog?.amount ?? quest.xpReward,
        });
      }
      await loadQuests();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to complete quest.'));
    } finally {
      setCompletingId(null);
    }
  }

  async function handleStrikeBoss(quest) {
    try {
      setActionError('');
      setStrikingId(quest.id);
      const result = await strikeBossQuest(quest.id, 25);
      if (result?.user) {
        setUserData(result.user);
      }
      if (result?.leveledUp && result?.user) {
        triggerLevelUp({
          fromLevel: result.previousLevel,
          toLevel: result.user.level,
          rank: result.user.rank,
          xpGained: result.xpLog?.amount ?? quest.xpReward,
        });
      }
      await loadQuests();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to strike boss quest.'));
    } finally {
      setStrikingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingQuest) return;
    try {
      setActionError('');
      setDeleting(true);
      await deleteQuest(deletingQuest.id);
      setDeletingQuest(null);
      await loadQuests();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to delete quest.'));
      setDeletingQuest(null);
    } finally {
      setDeleting(false);
    }
  }

  const hasActiveFilter = typeFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="space-y-4">
      <SystemPanel
        title="Quest Log"
        subtitle="DAILY • MAIN • BOSS"
        badge={
          <button
            type="button"
            onClick={openCreateModal}
            className="system-btn border border-sys-accent bg-sys-accent/20 px-3.5 text-xs uppercase text-sys-heading shadow-[0_0_12px_rgba(57,180,255,0.2)] hover:bg-sys-accent/30"
          >
            + Add Quest
          </button>
        }
      >
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-sys-muted">
              Type Filter
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {TYPE_FILTERS.map((item) => {
                const active = typeFilter === item.value;
                const isBoss = item.value === 'boss';
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setTypeFilter(item.value)}
                    className={[
                      'system-btn border px-2 text-xs uppercase',
                      active
                        ? isBoss
                          ? 'border-sys-boss bg-sys-boss/20 text-sys-boss'
                          : 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                        : 'border-sys-border/60 bg-sys-bg/70 text-sys-muted hover:text-sys-text',
                    ].join(' ')}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-sys-muted">
              Status Filter
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {STATUS_FILTERS.map((item) => {
                const active = statusFilter === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setStatusFilter(item.value)}
                    className={[
                      'system-btn border px-2 text-xs uppercase',
                      active
                        ? 'border-sys-accent bg-sys-accent/20 text-sys-heading'
                        : 'border-sys-border/60 bg-sys-bg/70 text-sys-muted hover:text-sys-text',
                    ].join(' ')}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </SystemPanel>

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
        <SystemPanel title="System Sync">
          <p className="py-4 text-center text-sm font-medium text-sys-muted">
            Loading quests from System database...
          </p>
        </SystemPanel>
      ) : error ? (
        <SystemPanel title="Connection Error">
          <p className="text-sm text-sys-boss">{error}</p>
          <button
            type="button"
            onClick={loadQuests}
            className="system-btn mt-3 w-full border border-sys-accent bg-sys-accent/20 px-4 text-sm uppercase text-sys-heading hover:bg-sys-accent/30"
          >
            Retry
          </button>
        </SystemPanel>
      ) : quests.length === 0 ? (
        <SystemPanel title="Empty Quest Log">
          <p className="text-sm leading-relaxed text-sys-muted">
            {hasActiveFilter
              ? 'No quests match your selected filters.'
              : 'No quests accepted yet. Add your first Daily, Main, or Boss quest to begin.'}
          </p>
          <div className="mt-3 flex gap-2">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setStatusFilter('all');
                }}
                className="system-btn flex-1 border border-sys-border bg-sys-bg/80 px-3 text-xs uppercase text-sys-muted hover:text-sys-text"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={openCreateModal}
              className="system-btn flex-1 border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading hover:bg-sys-accent/30"
            >
              + Add Quest
            </button>
          </div>
        </SystemPanel>
      ) : (
        <div className="space-y-3">
          {quests.map((quest) => (
            <QuestCard
              key={quest.id}
              quest={quest}
              completing={completingId === quest.id}
              striking={strikingId === quest.id}
              onComplete={handleCompleteQuest}
              onStrike={handleStrikeBoss}
              onEdit={openEditModal}
              onDelete={setDeletingQuest}
            />
          ))}
        </div>
      )}

      <QuestFormModal
        open={formOpen}
        initialQuest={editingQuest}
        onClose={() => {
          setFormOpen(false);
          setEditingQuest(null);
        }}
        onSubmit={handleSaveQuest}
      />

      <ConfirmDialog
        open={Boolean(deletingQuest)}
        title="Delete Quest"
        message={
          deletingQuest
            ? `Permanently delete "${deletingQuest.title}"? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setDeletingQuest(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
