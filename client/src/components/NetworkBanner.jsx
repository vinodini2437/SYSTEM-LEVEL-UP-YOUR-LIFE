import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';
import { useEffect, useState } from 'react';

export default function NetworkBanner() {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    let listener;
    let active = true;

    function handleOnline() {
      setOnline(true);
    }
    function handleOffline() {
      setOnline(false);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    async function syncNativeNetwork() {
      if (!Capacitor.isNativePlatform()) return;
      try {
        const status = await Network.getStatus();
        if (active) setOnline(status.connected);
        listener = await Network.addListener('networkStatusChange', (nextStatus) => {
          if (active) setOnline(nextStatus.connected);
        });
      } catch {
        // Fallback to browser online/offline listeners
      }
    }

    syncNativeNetwork();

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      listener?.remove();
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="safe-top sticky top-0 z-50 border-b border-sys-boss/70 bg-sys-panel/95 px-4 py-2 text-center text-xs font-bold uppercase tracking-[0.14em] text-sys-boss shadow-[0_4px_16px_rgba(7,16,31,0.9)]"
    >
      Offline — No internet connection detected
    </div>
  );
}
