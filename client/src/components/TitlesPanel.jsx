import { useState } from 'react';
import { extractErrorMessage } from '../api/client';
import { equipTitle } from '../api/status';
import { useAuth } from '../context/AuthContext';
import SystemPanel from './SystemPanel';

export default function TitlesPanel() {
  const { user, setUserData } = useAuth();
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');

  const titles = user?.titles || [];

  async function handleEquip(titleId) {
    try {
      setError('');
      setSavingId(titleId ?? '__unequip__');
      const updatedUser = await equipTitle(titleId);
      setUserData(updatedUser);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to update title.'));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <SystemPanel
      title="Titles"
      subtitle="HUNTER HONORIFICS"
      badge={
        user?.equippedTitle ? (
          <span className="rounded-lg border border-sys-gold/60 bg-sys-gold/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-sys-gold">
            {user.equippedTitle}
          </span>
        ) : null
      }
    >
      {error && (
        <p role="alert" className="mb-2.5 text-xs font-medium text-sys-boss">
          {error}
        </p>
      )}

      {titles.length === 0 ? (
        <p className="text-sm text-sys-muted">No titles available yet.</p>
      ) : (
        <ul className="space-y-2.5">
          {titles.map((t) => {
            const isSaving = savingId === t.id;
            return (
              <li
                key={t.id}
                className={[
                  'flex items-center justify-between gap-3 rounded-lg border p-3',
                  t.equipped
                    ? 'border-sys-gold/70 bg-sys-gold/10'
                    : t.unlocked
                      ? 'border-sys-border/70 bg-sys-bg/70'
                      : 'border-sys-border/30 bg-sys-bg/40 opacity-65',
                ].join(' ')}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold uppercase tracking-wider text-sys-heading">
                    {t.id}
                  </p>
                  <p className="text-xs text-sys-muted">{t.requirement}</p>
                </div>

                {t.equipped ? (
                  <button
                    type="button"
                    disabled={savingId !== null}
                    onClick={() => handleEquip(null)}
                    className="system-btn shrink-0 border border-sys-gold/70 bg-sys-gold/20 px-3 text-xs uppercase text-sys-gold hover:bg-sys-gold/30 disabled:opacity-60"
                  >
                    {savingId === '__unequip__' ? 'Saving...' : 'Equipped'}
                  </button>
                ) : t.unlocked ? (
                  <button
                    type="button"
                    disabled={savingId !== null}
                    onClick={() => handleEquip(t.id)}
                    className="system-btn shrink-0 border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading hover:bg-sys-accent/30 disabled:opacity-60"
                  >
                    {isSaving ? 'Equipping...' : 'Equip'}
                  </button>
                ) : (
                  <span className="shrink-0 rounded-md border border-sys-border/50 bg-sys-bg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-sys-muted">
                    Locked
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SystemPanel>
  );
}
