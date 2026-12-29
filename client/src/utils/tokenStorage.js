import { Capacitor } from '@capacitor/core';
import { SecureStorage } from '@capgo/capacitor-secure-storage';

const TOKEN_KEY = 'system_auth_token';

let cachedToken = null;

function isNative() {
  return Capacitor.isNativePlatform();
}

export function getCachedToken() {
  if (cachedToken) return cachedToken;
  if (!isNative() && typeof window !== 'undefined') {
    cachedToken = window.localStorage.getItem(TOKEN_KEY);
  }
  return cachedToken;
}

export async function initTokenStorage() {
  if (isNative()) {
    try {
      const { value } = await SecureStorage.get({ key: TOKEN_KEY });
      cachedToken = value || null;
      return cachedToken;
    } catch {
      cachedToken = null;
      return null;
    }
  }

  cachedToken = typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) : null;
  return cachedToken;
}

export async function setStoredToken(token) {
  cachedToken = token || null;

  if (isNative()) {
    if (token) {
      await SecureStorage.set({ key: TOKEN_KEY, value: token });
    } else {
      try {
        await SecureStorage.remove({ key: TOKEN_KEY });
      } catch {
        // Ignore missing key on clear
      }
    }
    return;
  }

  if (typeof window !== 'undefined') {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  }
}

export async function clearStoredToken() {
  await setStoredToken(null);
}
