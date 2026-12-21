import { authenticatedFetch } from "@/services/authenticatedApi";



export interface AdvancedMetrics {
  linesOfCode: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
  complexity: number;
  functions: number;
  classes: number;
  totalFunctionComplexity: number;
  averageComplexity: number;
  longestFunction: number;
  metricsSource: string;
}

export interface MetricsResponse {
  status: "success";
  language: string;
  metrics: AdvancedMetrics;
}

export async function requestMetrics(
  code: string,
  language: string
): Promise<AdvancedMetrics> {

  const response = await authenticatedFetch(
    "/api/metrics",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        code,
        language: language.toLowerCase().trim()
      })
    }
  );

  const data = await response.json();

  if (
    !response.ok ||
    data.status !== "success" ||
    !data.metrics
  ) {
    throw new Error(
      data.error || "Unable to calculate code metrics."
    );
  }

  return data.metrics as AdvancedMetrics;
}
