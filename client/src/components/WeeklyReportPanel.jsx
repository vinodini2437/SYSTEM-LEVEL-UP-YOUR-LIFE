import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import { fetchWeeklyReport } from '../api/reports';
import SystemPanel from './SystemPanel';

export default function WeeklyReportPanel() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const data = await fetchWeeklyReport();
      setReport(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load weekly report.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <SystemPanel
      title="Weekly Report"
      subtitle={
        report
          ? `${report.periodStartDayKey} → ${report.periodEndDayKey}`
          : 'LAST 7 DAYS'
      }
      badge={
        <button
          type="button"
          disabled={loading}
          onClick={loadReport}
          className="system-btn border border-sys-border bg-sys-bg/80 px-3 text-xs uppercase text-sys-heading hover:border-sys-accent disabled:opacity-60"
        >
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      }
    >
      {loading ? (
        <p className="py-2 text-sm text-sys-muted">Compiling 7-day report...</p>
      ) : error ? (
        <div>
          <p className="text-sm text-sys-boss">{error}</p>
          <button
            type="button"
            onClick={loadReport}
            className="system-btn mt-2 w-full border border-sys-accent bg-sys-accent/20 px-3 text-xs uppercase text-sys-heading"
          >
            Retry
          </button>
        </div>
      ) : !report ? (
        <p className="text-sm text-sys-muted">No weekly activity recorded yet.</p>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-sys-border/60 bg-sys-bg/70 p-2">
              <p className="text-[11px] uppercase tracking-wider text-sys-muted">Quests</p>
              <p className="text-xl font-bold text-sys-heading">{report.questsCompleted}</p>
            </div>
            <div className="rounded-lg border border-sys-border/60 bg-sys-bg/70 p-2">
              <p className="text-[11px] uppercase tracking-wider text-sys-muted">XP</p>
              <p className="text-xl font-bold text-sys-accent">+{report.xpEarned}</p>
            </div>
            <div className="rounded-lg border border-sys-border/60 bg-sys-bg/70 p-2">
              <p className="text-[11px] uppercase tracking-wider text-sys-muted">Streak</p>
              <p className="text-xl font-bold text-sys-gold">
                {report.streak?.current ?? 0}d
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {Object.entries(report.statChanges || {}).map(([statKey, gain]) => (
              <div
                key={statKey}
                className="flex items-center justify-between rounded-lg border border-sys-border/40 bg-sys-bg/60 px-3 py-2"
              >
                <span className="uppercase tracking-wider text-sys-muted">{statKey}</span>
                <span className="font-bold text-sys-heading">+{gain}</span>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-sys-accent/40 bg-sys-bg/70 p-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sys-accent">
              System AI Advice
            </p>
            {report.advice ? (
              <p className="mt-1 text-sm leading-relaxed text-sys-text">{report.advice}</p>
            ) : (
              <p className="mt-1 text-xs leading-relaxed text-sys-muted">
                AI advice is temporarily unavailable, but your 7-day progress numbers above
                are fully up to date.
              </p>
            )}
          </div>
        </div>
      )}
    </SystemPanel>
  );
}
