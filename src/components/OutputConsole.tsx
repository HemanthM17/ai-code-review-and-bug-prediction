
import { useState } from "react";
import {
  Terminal,
  Play,
  Loader2,
  Copy,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";

import {
  executeCode,
  type ExecutionResult,
} from "@/services/codeExecutionApi";

interface OutputConsoleProps {
  code: string;
  language: string;
}

export const OutputConsole = ({
  code,
  language,
}: OutputConsoleProps) => {
  const [stdin, setStdin] = useState("");
  const [result, setResult] =
    useState<ExecutionResult | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState("");

  const supportedLanguage = ["python", "java"].includes(
    language.toLowerCase()
  );

  const runCode = async () => {
    if (!code.trim() || !supportedLanguage) return;

    setIsRunning(true);
    setResult(null);
    setError("");

    try {
      const executionResult = await executeCode(
        code,
        language,
        stdin
      );

      setResult(executionResult);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to execute code."
      );
    } finally {
      setIsRunning(false);
    }
  };

  const copyOutput = async () => {
    if (!result) return;

    try {
      await navigator.clipboard.writeText(result.output);

      toast({
        title: "Output copied",
        description: "Console output copied to clipboard.",
      });
    } catch {
      toast({
        title: "Copy failed",
        variant: "destructive",
      });
    }
  };

  const clearConsole = () => {
    setResult(null);
    setError("");
  };

  return (
    <Card className="card-gradient border-primary/20">
      <CardHeader>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Terminal className="w-8 h-8 text-primary" />

            <div>
              <CardTitle>Output Console</CardTitle>

              <CardDescription>
                Execute your code in an isolated Docker environment
              </CardDescription>
            </div>
          </div>

          <Button
            onClick={runCode}
            disabled={
              isRunning ||
              !code.trim() ||
              !supportedLanguage
            }
            className="gap-2"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Run Code
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          <Badge variant="outline">
            {language.toUpperCase()}
          </Badge>

          <Badge variant="secondary">
            Docker Runtime
          </Badge>
        </div>

        {!supportedLanguage && (
          <p className="text-sm text-muted-foreground">
            Code execution currently supports Python and Java.
          </p>
        )}

        {language.toLowerCase() === "java" && (
          <p className="text-sm text-muted-foreground">
            Java class names are detected automatically. Use a single-file Java program with a main method.
          </p>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium">
            Program Input (stdin)
          </label>

          <Textarea
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            placeholder="Enter program input here, one value per line..."
            className="font-mono min-h-20"
            disabled={isRunning}
          />
        </div>

        <div className="rounded-lg border border-slate-700 bg-slate-950 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />

              <span className="text-sm text-slate-300">
                Terminal Output
              </span>
            </div>

            <div className="flex gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={copyOutput}
                disabled={!result}
                title="Copy output"
                className="text-slate-400"
              >
                <Copy className="w-4 h-4" />
              </Button>

              <Button
                size="icon"
                variant="ghost"
                onClick={clearConsole}
                disabled={isRunning}
                title="Clear console"
                className="text-slate-400"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="min-h-48 max-h-96 overflow-auto p-4">
            {isRunning && (
              <div className="flex items-center gap-2 text-cyan-400">
                <Loader2 className="w-4 h-4 animate-spin" />
                Executing program...
              </div>
            )}

            {!isRunning && !result && !error && (
              <p className="font-mono text-sm text-slate-500">
                Click Run Code to execute your program.
              </p>
            )}

            {error && (
              <pre className="whitespace-pre-wrap break-words text-red-400 text-sm">
                {error}
              </pre>
            )}

            {result && (
              <pre
                className={`whitespace-pre-wrap break-words font-mono text-sm ${
                  result.status === "success"
                    ? "text-green-400"
                    : "text-red-400"
                }`}
              >
                {result.output || "(No output)"}
              </pre>
            )}
          </div>

          {result && (
            <div className="flex items-center justify-between gap-3 flex-wrap border-t border-slate-700 px-4 py-3 text-xs">
              <div className="flex items-center gap-2">
                {result.status === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-green-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-400" />
                )}

                <span className="text-slate-300">
                  {result.status === "success"
                    ? "Execution successful"
                    : result.status === "timeout"
                    ? "Execution timed out"
                    : result.status === "output_limit"
                    ? "Output limit exceeded"
                    : "Execution failed"}
                </span>
              </div>

              <div className="flex items-center gap-3 text-slate-400">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {result.execution_time}s
                </span>

                <span>
                  Exit code: {result.exit_code}
                </span>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
