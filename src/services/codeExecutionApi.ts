import { authenticatedFetch } from "@/services/authenticatedApi";



export interface ExecutionResult {
  status: "success" | "error" | "timeout" | "output_limit";
  language: string;
  output: string;
  exit_code: number;
  execution_time: number;
}

export async function executeCode(
  code: string,
  language: string,
  stdin: string = ""
): Promise<ExecutionResult> {
  const response = await authenticatedFetch(
    "/api/execute",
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
      data.error || "Code execution failed."
    );
  }

  return data;
}
