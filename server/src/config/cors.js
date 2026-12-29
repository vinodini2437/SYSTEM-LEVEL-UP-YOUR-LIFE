const CAPACITOR_ORIGINS = [
  'https://localhost',
  'capacitor://localhost',
  'http://localhost',
];

/**
 * Builds the deduplicated list of allowed CORS origins from CLIENT_URL plus Capacitor WebView origins.
 */
export function buildAllowedOrigins(clientUrl = '') {
  const configured = String(clientUrl)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return [...new Set([...configured, ...CAPACITOR_ORIGINS])];
}

/**
 * Returns true if the request origin is permitted (missing origin or in allowlist).
 */
export function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return true;
  return allowedOrigins.includes(origin);
}
