import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/status', label: 'Status' },
  { to: '/quests', label: 'Quests' },
  { to: '/dungeon', label: 'Focus' },
  { to: '/guild', label: 'Guild' },
  { to: '/system', label: 'System' },
];

export default function AppShell() {
  const { user, logout } = useAuth();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col sm:max-w-[440px] md:max-w-[520px]">
      <header className="safe-top sticky top-0 z-20 border-b border-sys-border/70 bg-sys-bg/95 px-4 pb-3 pt-3 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-sys-accent shadow-[0_0_8px_#39b4ff]" />
              <span className="text-lg font-bold uppercase tracking-[0.18em] text-sys-heading">
                System
              </span>
            </div>
            <p className="truncate text-xs font-medium tracking-wider text-sys-muted">
              HUNTER: <span className="text-sys-text">{user?.username}</span>
              <span className="mx-1.5 text-sys-border">|</span>
              RANK <span className="font-bold text-sys-gold">{user?.rank || 'E'}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={logout}
            className="system-btn shrink-0 border border-sys-border bg-sys-panel px-3.5 text-xs uppercase text-sys-muted hover:border-sys-accent hover:text-sys-text"
          >
            Log Out
          </button>
        </div>
      </header>

      <main className="safe-main flex-1 px-4 pt-4">
        <Outlet />
      </main>

      <nav
        aria-label="Primary navigation"
        className="safe-bottom fixed bottom-0 left-1/2 z-30 w-full max-w-[390px] -translate-x-1/2 border-t border-sys-border bg-sys-panel/95 px-3 py-2 shadow-[0_-4px_20px_rgba(7,16,31,0.85)] backdrop-blur-md sm:max-w-[440px] md:max-w-[520px]"
      >
        <ul className="grid grid-cols-5 gap-1">
          {navItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  [
                    'flex min-h-[44px] items-center justify-center rounded-[10px] border text-[11px] font-bold uppercase tracking-[0.06em] transition-colors sm:text-xs',
                    isActive
                      ? 'border-sys-accent bg-sys-accent/20 text-sys-heading shadow-[0_0_14px_rgba(57,180,255,0.22)]'
                      : 'border-transparent text-sys-muted hover:border-sys-border/60 hover:text-sys-text',
                  ].join(' ')
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
