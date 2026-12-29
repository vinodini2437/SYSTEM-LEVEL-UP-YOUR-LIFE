import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SystemPanel from './SystemPanel';

function FullscreenStatus({ message, actionLabel, onAction }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[390px] items-center justify-center px-4 py-8 sm:max-w-[440px]">
      <SystemPanel title="System Sync" className="w-full text-center">
        <p className="py-4 text-base font-medium text-sys-text">{message}</p>
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            className="system-btn w-full border border-sys-accent bg-sys-accent/15 px-4 text-sm uppercase text-sys-heading hover:bg-sys-accent/25"
          >
            {actionLabel}
          </button>
        )}
      </SystemPanel>
    </div>
  );
}

export function ProtectedRoute() {
  const { isAuthenticated, loading, authError, refreshUser, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullscreenStatus message="Synchronizing Hunter Profile..." />;
  }

  if (authError && !isAuthenticated) {
    return (
      <FullscreenStatus
        message={authError}
        actionLabel="Retry Sync"
        onAction={refreshUser}
      />
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet context={{ logout }} />;
}

export function PublicOnlyRoute() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <FullscreenStatus message="Checking System Credentials..." />;
  }

  if (isAuthenticated) {
    return <Navigate to="/status" replace />;
  }

  return <Outlet />;
}
