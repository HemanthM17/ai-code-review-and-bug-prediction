import { authenticatedFetch } from "@/services/authenticatedApi";


import type { ExecutionResult } from "@/services/codeExecutionApi";


export interface ValidationAttempt {
  attempt: number;
  corrected_code: string;
  explanation: string;
  execution: ExecutionResult;
}

export interface ValidationResult {
  status: "success" | "not_validated";
  validated: boolean;
  attempt_count: number;
  corrected_code: string;
  explanation: string;
  execution: ExecutionResult;
  attempts: ValidationAttempt[];
}

export async function validateAIFix(
  code: string,
  language: string,
  stdin: string = ""
): Promise<ValidationResult> {
  const response = await authenticatedFetch(
    "/api/validate-fix",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        code,
        language: language.toLowerCase(),
        stdin,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || "Automatic validation failed."
    );
  }

  return data;
}
