/**
 * API base URL (includes /api).
 * Browser: prefers runtime window.__ENV__ (written by Docker entrypoint).
 * Server: uses process.env (Dokploy runtime env works for Node).
 */
export function getApiUrl(): string {
  if (typeof window !== "undefined") {
    const runtime = window.__ENV__?.NEXT_PUBLIC_API_URL?.trim();
    if (runtime) return runtime.replace(/\/$/, "");
  }

  const fromEnv = process.env.NEXT_PUBLIC_API_URL?.trim();
  return (fromEnv || "http://localhost:5000/api").replace(/\/$/, "");
}

/** Socket.io origin (API host without /api). */
export function getSocketUrl(): string {
  return getApiUrl().replace(/\/api\/?$/, "");
}
