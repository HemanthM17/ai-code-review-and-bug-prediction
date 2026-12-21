import { authenticatedFetch } from "@/services/authenticatedApi";


import type { Issue } from "@/utils/codeAnalysis";


export interface StaticIssue extends Issue {
  source: string;
}

export interface StaticAnalysisResult {
  status: "success";
  language: string;
  total_issues: number;
  critical: number;
  warnings: number;
  info: number;
  issues: StaticIssue[];
}

export async function requestStaticAnalysis(
  code: string,
  language: string
): Promise<StaticAnalysisResult> {
  const response = await authenticatedFetch(
    "/api/static-analysis",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        code,
        language: language.toLowerCase(),
      }),
    }
  );

  const data = await response.json();

  if (!response.ok || data.status !== "success") {
    throw new Error(
      data.error || "Static analysis failed."
    );
  }

  if (!Array.isArray(data.issues)) {
    throw new Error("Invalid static analysis response.");
  }

  return data;
}
