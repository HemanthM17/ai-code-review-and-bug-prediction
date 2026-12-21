
import { authenticatedFetch } from "@/services/authenticatedApi";
import type { AnalysisResult } from "@/utils/codeAnalysis";

export interface HistoryRecord {
  id: number;
  language: string;
  quality_score: number;
  critical_count: number;
  warning_count: number;
  info_count: number;
  created_at: string;
}

export interface HistoryReport {
  reportVersion: string;
  language: string;
  score: number;
  scoreType: string;
  metrics: Record<string, number>;
  issueCounts: {
    critical: number;
    warning: number;
    info: number;
  };
  reportType: string;
}

export interface HistoryDetail {
  status: string;
  id: number;
  created_at: string;
  report: HistoryReport;
}

async function parseResponse(response: Response) {
  const data = await response.json();

  if (!response.ok || data.status !== "success") {
    throw new Error(
      data.error || "History request failed."
    );
  }

  return data;
}

export async function saveReviewHistory(
  result: AnalysisResult,
  language: string
): Promise<number> {

  const response = await authenticatedFetch(
    "/api/history",
    {
      method: "POST",
      body: JSON.stringify({
        language: language.toLowerCase(),
        score: result.score,
        metrics: result.metrics,
        issues: result.issues
          .filter(issue => issue.source !== "System")
          .map(issue => ({
            type: issue.type
          }))
      })
    }
  );

  const data = await parseResponse(response);

  return data.id;
}

export async function getReviewHistory():
  Promise<HistoryRecord[]> {

  const response = await authenticatedFetch(
    "/api/history",
    {
      method: "GET"
    }
  );

  const data = await parseResponse(response);

  return data.history;
}

export async function getHistoryReport(
  id: number
): Promise<HistoryDetail> {

  const response = await authenticatedFetch(
    `/api/history/${id}`,
    {
      method: "GET"
    }
  );

  return await parseResponse(response);
}

export async function deleteHistoryRecord(
  id: number
): Promise<void> {

  const response = await authenticatedFetch(
    `/api/history/${id}`,
    {
      method: "DELETE"
    }
  );

  await parseResponse(response);
}
