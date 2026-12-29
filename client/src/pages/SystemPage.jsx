import SystemPanel from '../components/SystemPanel';
import { useAuth } from '../context/AuthContext';

export default function SystemPage() {
  const { user, logout } = useAuth();

  return (
    <div className="space-y-4">
      <SystemPanel title="System AI" subtitle="QUEST GENERATOR">
        <p className="text-sm leading-relaxed text-sys-muted">
          Gemini-powered quest suggestions and approval workflows will unlock in Phase 4. You will
          be able to enter a goal and available free time, inspect suggested quests, and approve
          them before saving.
        </p>
      </SystemPanel>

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
