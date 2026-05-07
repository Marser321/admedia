/**
 * API Client Helper for Inteligencia CRM
 * Ensures every request includes the necessary context (locationId, viewMode).
 */

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  // Get context from localStorage (sync with AppStateContext)
  const locationId = typeof window !== 'undefined' ? localStorage.getItem("ghl_location_id") || "all" : "all";
  const viewMode = typeof window !== 'undefined' ? localStorage.getItem("view_mode") || "user" : "user";

  const headers = new Headers(options.headers);
  headers.set("x-ghl-location-id", locationId);
  headers.set("x-view-mode", viewMode);
  
  if (!headers.has("Content-Type") && options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error || `HTTP error! status: ${response.status}`);
  }

  return response.json();
}

/**
 * Example usage:
 * const data = await apiRequest("/api/snapshots/list");
 */
