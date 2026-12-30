import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const ROOT_EXIT_ROUTES = new Set(['/status', '/login']);

export function useNativeCapabilities() {
  const location = useLocation();
  const navigate = useNavigate();
  const pathnameRef = useRef(location.pathname);

  useEffect(() => {
    pathnameRef.current = location.pathname;
  }, [location.pathname]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return undefined;
    }

    let backListener;
    let keyboardListener;

    async function registerNativeListeners() {
      backListener = await CapacitorApp.addListener('backButton', ({ canGoBack }) => {
        const openDialog = document.querySelector('[role="dialog"]');
        if (openDialog) {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          return;
        }

        const currentPath = pathnameRef.current;
        if (
          currentPath === '/quests' ||
          currentPath === '/dungeon' ||
          currentPath === '/guild' ||
          currentPath === '/system'
        ) {
          navigate('/status', { replace: true });
          return;
        }
        if (currentPath === '/register') {
          navigate('/login', { replace: true });
          return;
        }
        if (!ROOT_EXIT_ROUTES.has(currentPath) && canGoBack) {
          navigate(-1);
          return;
        }

        CapacitorApp.exitApp();
      });

      keyboardListener = await Keyboard.addListener('keyboardDidShow', () => {
        const activeEl = document.activeElement;
        if (
          activeEl &&
          (activeEl.tagName === 'INPUT' ||
            activeEl.tagName === 'TEXTAREA' ||
            activeEl.tagName === 'SELECT')
        ) {
          activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }

    registerNativeListeners();

    return () => {
      backListener?.remove();
      keyboardListener?.remove();
    };
  }, [navigate]);
}
