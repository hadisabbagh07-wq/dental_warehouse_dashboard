// Security and cache headers for the static host (Cloudflare Pages `_headers`, docs/deployment.md).
// Pure helpers: scripts/write-headers.mjs writes the file, tests/scripts covers the rules.

/** The API origin the CSP lets the page talk to. Production must use HTTPS. */
export function apiOrigin(apiBaseUrl) {
  let url;
  try {
    url = new URL(apiBaseUrl);
  } catch {
    throw new Error(`VITE_API_BASE_URL is not a URL: "${apiBaseUrl}"`);
  }
  if (url.protocol !== 'https:') throw new Error(`VITE_API_BASE_URL must use https: "${apiBaseUrl}"`);
  return url.origin;
}

/** Content-Security-Policy: no inline or third-party scripts (ADR-0003 keeps the token in sessionStorage). */
export function contentSecurityPolicy(apiBaseUrl) {
  const api = apiOrigin(apiBaseUrl);
  return [
    "default-src 'self'",
    "script-src 'self'",
    // Recharts and Radix set inline style attributes; inline scripts stay blocked.
    "style-src 'self' 'unsafe-inline'",
    // Vite inlines the smallest font subsets into the CSS as data: URIs.
    "font-src 'self' data:",
    `connect-src 'self' ${api}`,
    // Product images come from the API host; blob: for local previews before upload.
    `img-src 'self' data: blob: ${api}`,
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

/** The whole `_headers` file. HTML keeps the host's default revalidation; hashed assets are immutable. */
export function headersFile(apiBaseUrl) {
  return [
    '/*',
    `  Content-Security-Policy: ${contentSecurityPolicy(apiBaseUrl)}`,
    '  Strict-Transport-Security: max-age=31536000',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: no-referrer',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n');
}
