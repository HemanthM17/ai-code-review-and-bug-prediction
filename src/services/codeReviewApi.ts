import { authenticatedFetch } from "@/services/authenticatedApi";


interface CodeReviewResponse {
  status: string;
  language: string;
  review?: string;
  error?: string;
}

export async function requestAIReview(
  code: string,
  language: string
): Promise<string> {
  const response = await authenticatedFetch("/api/review", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      code,
      language: language.toLowerCase(),
    }),
  });

  let data: CodeReviewResponse;

  try {
    data = await response.json();
  } catch {
    throw new Error("The backend returned an invalid response.");
  }

  if (!response.ok || data.status !== "success" || !data.review) {
    throw new Error(
      data.error || `AI review failed. Server status: ${response.status}`
    );
  }

  return data.review;
}
export async function requestAIFix(
  code: string,
  language: string
): Promise<string> {
  const response = await authenticatedFetch("/api/fix", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      code,
      language: language.toLowerCase(),
    }),
  });

  const data = await response.json();

  if (!response.ok || data.status !== "success" || !data.fix) {
    throw new Error(data.error || "Unable to generate AI fix.");
  }

  return data.fix;
}