export type ApiError = Error & { status?: number };

function apiBase(): string {
  const configured = import.meta.env.VITE_API_URL as string | undefined;
  if (configured) return configured.replace(/\/$/, "");
  if (typeof window === "undefined") return "http://127.0.0.1:4000";
  // This makes phones on the same Wi-Fi call the API on the laptop hosting the app.
  return `${window.location.protocol}//${window.location.hostname}:4000`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${apiBase()}${path}`, { ...options, headers });
  } catch {
    throw new Error("Cannot reach the CampusCravings backend. Check that the API terminal is running.");
  }

  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    const error = new Error(payload.error || `Request failed (${response.status}).`) as ApiError;
    error.status = response.status;
    throw error;
  }
  return payload;
}
