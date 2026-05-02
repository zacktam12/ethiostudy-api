/**
 * Parses the comma-separated FRONTEND_URL env var and returns:
 * - all origins as an array (for CORS)
 * - the first non-localhost origin (for redirect URLs, emails, etc.)
 * - the first origin overall as fallback
 */

export function getFrontendUrls(frontendUrlEnv?: string): string[] {
  return (frontendUrlEnv || 'http://localhost:3000')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
}

export function getProductionFrontendUrl(frontendUrlEnv?: string): string {
  const urls = getFrontendUrls(frontendUrlEnv);
  return urls.find((u) => !u.includes('localhost')) || urls[0];
}
