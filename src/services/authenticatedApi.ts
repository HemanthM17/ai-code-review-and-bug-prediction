
import { supabase } from "@/integrations/supabase/client";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:5000"
).replace(/\/$/, "");

export async function authenticatedFetch(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {

  const { data, error } = await supabase.auth.getSession();

  if (error) {
    throw new Error("Unable to retrieve your login session.");
  }

  const token = data.session?.access_token;

  if (!token) {
    throw new Error("Please sign in to continue.");
  }

  if (!endpoint.startsWith("/api/")) {
    throw new Error("Invalid API endpoint.");
  }

  const headers = new Headers(options.headers);

  headers.set("Authorization", `Bearer ${token}`);

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(
    `${API_BASE_URL}${endpoint}`,
    {
      ...options,
      headers,
      redirect: "error",
    }
  );

  const usageEndpoints = [
    "/api/review",
    "/api/fix",
    "/api/execute",
    "/api/validate-fix",
    "/api/static-analysis",
    "/api/metrics"
  ];

  if (usageEndpoints.includes(endpoint)) {
    window.dispatchEvent(
      new Event("api-usage-updated")
    );
  }

  if (response.status === 401) {
    throw new Error(
      "Your session is invalid or expired. Please sign in again."
    );
  }

  return response;
}

export interface AuthCheckResponse {
  status: string;
  authenticated: boolean;
  user_id: string;
}

export async function checkBackendAuth(): Promise<AuthCheckResponse> {

  const response = await authenticatedFetch(
    "/api/auth-check",
    {
      method: "GET",
    }
  );

  const data = await response.json();

  if (!response.ok || !data.authenticated) {
    throw new Error(
      data.error || "Backend authentication failed."
    );
  }

  return data;
}
