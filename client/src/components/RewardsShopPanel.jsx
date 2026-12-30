import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import {
  createReward,
  deleteReward,
  fetchRewards,
  redeemReward,
} from '../api/rewards';
import { useAuth } from '../context/AuthContext';
import ConfirmDialog from './ConfirmDialog';
import SystemPanel from './SystemPanel';

export default function RewardsShopPanel() {
  const { user, setUserData } = useAuth();
  const [rewards, setRewards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [title, setTitle] = useState('');
  const [coinPrice, setCoinPrice] = useState('10');
  const [creating, setCreating] = useState(false);
  const [redeemingId, setRedeemingId] = useState(null);
  const [deletingReward, setDeletingReward] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const coins = user?.coins ?? 0;

  const loadRewards = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const list = await fetchRewards();
      setRewards(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load rewards.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRewards();
  }, [loadRewards]);

  async function handleCreate(event) {
    event.preventDefault();
    setActionError('');
    const trimmed = title.trim();
    const price = Number(coinPrice);

    if (!trimmed || trimmed.length > 100) {
      setActionError('Reward title must be between 1 and 100 characters.');
      return;
    }
    if (!Number.isInteger(price) || price < 1 || price > 100000) {
      setActionError('Coin price must be a whole number of at least 1.');
      return;
    }

    try {
      setCreating(true);
      await createReward({ title: trimmed, coinPrice: price });
      setTitle('');
      setCoinPrice('10');
      await loadRewards();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to create reward.'));
    } finally {
      setCreating(false);
    }
  }

  async function handleRedeem(reward) {
    try {
      setActionError('');
      setRedeemingId(reward.id);
      const result = await redeemReward(reward.id);
      if (result?.user) {
        setUserData(result.user);
      }
      await loadRewards();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to redeem reward.'));
    } finally {
      setRedeemingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingReward) return;
    try {
      setActionError('');
      setDeleting(true);
      await deleteReward(deletingReward.id);
      setDeletingReward(null);
      await loadRewards();
    } catch (err) {
      setActionError(extractErrorMessage(err, 'Unable to delete reward.'));
      setDeletingReward(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SystemPanel
      title="Rewards Shop"
      subtitle="1 COIN PER 5 QUEST XP"
      badge={
        <span className="rounded-lg border border-sys-gold/60 bg-sys-gold/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sys-gold">
          {coins} Coins
        </span>
      }
    >
      <form onSubmit={handleCreate} className="space-y-2.5" noValidate>
        <div className="grid grid-cols-3 gap-2">
          <input
            type="text"
            aria-label="Reward name"
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Coffee break / Episode"
            className="col-span-2 min-h-[44px] rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm text-sys-text placeholder:text-sys-muted/60 focus:border-sys-accent focus:outline-none"
          />
          <input
            type="number"
            aria-label="Coin price"
            min={1}
            max={100000}
            value={coinPrice}
            onChange={(e) => setCoinPrice(e.target.value)}
            className="min-h-[44px] rounded-[10px] border border-sys-border bg-sys-bg/80 px-3 text-sm text-sys-text focus:border-sys-accent focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="system-btn w-full border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading hover:bg-sys-accent/30 disabled:opacity-60"
        >
          {creating ? 'Adding Reward...' : '+ Create Reward'}
        </button>
      </form>

      {actionError && (
        <p role="alert" className="mt-2.5 text-xs font-medium text-sys-boss">
          {actionError}
        </p>
      )}

      {loading ? (
        <p className="mt-3 text-sm text-sys-muted">Loading rewards...</p>
      ) : error ? (
        <div className="mt-3">
          <p className="text-sm text-sys-boss">{error}</p>
          <button
            type="button"
            onClick={loadRewards}
            className="system-btn mt-2 w-full border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading"
          >
            Retry
          </button>
        </div>
      ) : rewards.length === 0 ? (
        <p className="mt-3 text-sm text-sys-muted">
          No rewards created yet. Add a custom reward above and redeem it with quest coins.
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rewards.map((reward) => {
            const canAfford = coins >= reward.coinPrice;
            const isRedeeming = redeemingId === reward.id;
            return (
              <li
                key={reward.id}
                className="rounded-lg border border-sys-border/60 bg-sys-bg/70 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-sys-text">{reward.title}</p>
                    <p className="text-xs text-sys-muted">
                      Redeemed {reward.redeemedCount}x
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-sys-gold/60 bg-sys-gold/10 px-2 py-0.5 text-xs font-bold text-sys-gold">
                    {reward.coinPrice} Coins
                  </span>
                </div>

                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    disabled={!canAfford || isRedeeming}
                    onClick={() => handleRedeem(reward)}
                    className="system-btn flex-1 border border-sys-gold/70 bg-sys-gold/15 px-3 text-xs uppercase text-sys-gold hover:bg-sys-gold/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isRedeeming
                      ? 'Redeeming...'
                      : canAfford
                        ? 'Redeem'
                        : 'Need More Coins'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingReward(reward)}
                    className="system-btn border border-sys-boss/60 bg-sys-boss/10 px-3 text-xs uppercase text-sys-boss hover:bg-sys-boss/20"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(deletingReward)}
        title="Delete Reward"
        message={
          deletingReward ? `Delete reward "${deletingReward.title}"?` : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setDeletingReward(null)}
        onConfirm={handleConfirmDelete}
      />
    </SystemPanel>
  );
}
