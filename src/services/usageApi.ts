import { authenticatedFetch } from "@/services/authenticatedApi";

export type UsageFeature =
  | "review"
  | "fix"
  | "execute"
  | "validate-fix"
  | "static-analysis"
  | "metrics";

export interface FeatureUsage {
  used: number;
  limit: number;
  remaining: number;
}

export interface UsageSummary {
  status: "success";
  plan: "free" | "pro";
  date: string;
  timezone: string;
  features: Record<UsageFeature, FeatureUsage>;
}

export async function getUsageSummary(
  signal?: AbortSignal
): Promise<UsageSummary> {

  const response = await authenticatedFetch(
    "/api/usage",
    {
      method: "GET",
      signal
    }
  );

  const data = await response.json();

  if (!response.ok || data.status !== "success") {
    throw new Error(
      data.error || "Unable to retrieve daily usage."
    );
  }

  return data;
}