
import { useState } from "react";
import {
  Play,
  Loader2,
  GitCompare,
  Terminal,
  Clock,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

import {
  executeCode,
  type ExecutionResult,
} from "@/services/codeExecutionApi";

interface CodeComparisonProps {
  originalCode: string;
  correctedCode: string;
  language: string;
}

interface ResultPanelProps {
  title: string;
  result: ExecutionResult | null;
}

const ResultPanel = ({
  title,
  result,
}: ResultPanelProps) => (
  <div className="min-w-0 rounded-lg border border-slate-700 bg-slate-950 overflow-hidden">
    <div className="flex items-center gap-2 border-b border-slate-700 p-3">
      <Terminal className="w-4 h-4 text-cyan-400" />
      <h3 className="font-semibold text-sm text-slate-200">
        {title}
      </h3>
    </div>

    <div className="p-4 min-h-40 max-h-80 overflow-auto">
      {result ? (
        <pre
          className={`font-mono text-sm whitespace-pre-wrap break-words ${
            result.status === "success"
              ? "text-green-400"
              : "text-red-400"
          }`}
        >
          {result.output || "(No output)"}
        </pre>
      ) : (
        <p className="text-sm text-slate-500">
          Waiting for execution...
        </p>
      )}
    </div>

    {result && (
      <div className="border-t border-slate-700 p-3 space-y-2 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          {result.status === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-green-400" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400" />
          )}

          <span>
            Status: {result.status}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4" />
          Execution time: {result.execution_time}s
        </div>

        <div>
          Exit code: {result.exit_code}
        </div>
      </div>
    )}
  </div>
);

export const CodeComparison = ({
  originalCode,
  correctedCode,
  language,
}: CodeComparisonProps) => {
  const [stdin, setStdin] = useState("");

  const [originalResult, setOriginalResult] =
    useState<ExecutionResult | null>(null);

  const [correctedResult, setCorrectedResult] =
    useState<ExecutionResult | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");

  const supportedLanguage = ["python", "java"].includes(
    language.toLowerCase()
  );

  const runPrograms = async (compare: boolean) => {
    if (!supportedLanguage || !correctedCode.trim()) return;

    setIsRunning(true);
    setError("");
    setOriginalResult(null);
    setCorrectedResult(null);

    try {
      if (compare) {
        setProgress("Executing original code...");

        const original = await executeCode(
          originalCode,
          language,
          stdin
        );

        setOriginalResult(original);
      }

      setProgress("Executing corrected code...");

      const corrected = await executeCode(
        correctedCode,
        language,
        stdin
      );

      setCorrectedResult(corrected);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Code execution failed."
      );
    } finally {
      setIsRunning(false);
      setProgress("");
    }
  };

  return (
    <Card className="card-gradient border-primary/20">
      <CardHeader>
        <div className="flex items-center gap-3">
          <GitCompare className="w-8 h-8 text-primary" />

          <div>
            <CardTitle>Code Execution Comparison</CardTitle>

            <CardDescription>
              Test original and AI-corrected code
              using the Docker execution engine.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">
            Shared Program Input (stdin)
          </label>

          <Textarea
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            placeholder="Enter input values, one per line..."
            className="font-mono min-h-20"
            disabled={isRunning}
          />

          <p className="text-xs text-muted-foreground">
            Both programs receive the same input.
            Leave empty if no input is required.
          </p>
        </div>

        {language.toLowerCase() === "java" && (
          <p className="text-sm text-muted-foreground">
            Java class names are detected automatically for both programs.
          </p>
        )}

        <div className="flex gap-3 flex-wrap">
          <Button
            onClick={() => runPrograms(false)}
            disabled={
              isRunning ||
              !supportedLanguage ||
              !correctedCode.trim()
            }
            className="gap-2"
          >
            <Play className="w-4 h-4" />
            Run Corrected Code
          </Button>

          <Button
            variant="outline"
            onClick={() => runPrograms(true)}
            disabled={
              isRunning ||
              !supportedLanguage ||
              !originalCode.trim() ||
              !correctedCode.trim()
            }
            className="gap-2"
          >
            <GitCompare className="w-4 h-4" />
            Run & Compare
          </Button>
        </div>

        {isRunning && (
          <div className="flex items-center gap-2 text-primary">
            <Loader2 className="w-5 h-5 animate-spin" />
            {progress}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ResultPanel
            title="Original Output"
            result={originalResult}
          />

          <ResultPanel
            title="Corrected Output"
            result={correctedResult}
          />
        </div>

        {originalResult && correctedResult && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 space-y-2">
            <h3 className="font-semibold text-primary">
              Comparison Summary
            </h3>

            <p className="text-sm">
              Original status: {originalResult.status}
            </p>

            <p className="text-sm">
              Corrected status: {correctedResult.status}
            </p>

            <p className="text-sm">
              Output: {
                originalResult.output === correctedResult.output
                  ? "Identical"
                  : "Different"
              }
            </p>

            {originalResult.status !== "success" &&
              correctedResult.status === "success" && (
                <p className="text-sm text-green-500">
                  The corrected program completed successfully
                  while the original program failed.
                </p>
              )}

            {correctedResult.status !== "success" && (
              <p className="text-sm text-red-400">
                The corrected program still has execution issues.
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              Successful execution does not guarantee logical
              correctness. Review the output and test additional inputs.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
