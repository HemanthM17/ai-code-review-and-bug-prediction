
import { useState } from "react";
import {
  ShieldCheck,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Terminal,
  Clock,
} from "lucide-react";

import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { CodeComparison } from "@/components/CodeComparison";

import {
  validateAIFix,
  type ValidationResult,
} from "@/services/fixValidationApi";

interface AutoFixValidationProps {
  code: string;
  language: string;
}

export const AutoFixValidation = ({
  code,
  language,
}: AutoFixValidationProps) => {
  const [stdin, setStdin] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] =
    useState<ValidationResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const supportedLanguage = ["python", "java"].includes(
    language.toLowerCase()
  );

  const handleValidate = async () => {
    if (!code.trim() || !supportedLanguage) return;

    setIsLoading(true);
    setResult(null);
    setError("");
    setCopied(false);

    try {
      const response = await validateAIFix(
        code,
        language,
        stdin
      );

      setResult(response);

      toast({
        title: response.validated
          ? "Execution Validation Passed"
          : "Validation Incomplete",
        description: `Completed ${response.attempt_count} attempt(s).`,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Automatic validation failed."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const copyCode = async () => {
    if (!result) return;

    try {
      await navigator.clipboard.writeText(
        result.corrected_code
      );

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);

      toast({
        title: "Corrected code copied",
      });
    } catch {
      toast({
        title: "Copy failed",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="card-gradient border-primary/20">
      <CardHeader>
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-primary" />

          <div>
            <CardTitle>
              Automatic AI Fix Validation
            </CardTitle>

            <CardDescription>
              Generate, execute and repair code automatically
              using Gemini and Docker.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="flex gap-2 flex-wrap">
          <Badge variant="outline">Gemini AI</Badge>
          <Badge variant="outline">Docker Runtime</Badge>
          <Badge variant="secondary">Max 3 Attempts</Badge>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">
            Program Input (stdin)
          </label>

          <Textarea
            value={stdin}
            onChange={(e) => {
              setStdin(e.target.value);
              setResult(null);
              setError("");
            }}
            placeholder="Enter optional program input..."
            disabled={isLoading}
            className="font-mono min-h-20"
          />
        </div>

        <p className="text-xs text-muted-foreground">
          Source code, program input and execution errors
          may be sent to Gemini. Do not include secrets.
        </p>

        {!supportedLanguage && (
          <p className="text-sm text-muted-foreground">
            Automatic validation supports Python and Java.
          </p>
        )}

        <Button
          onClick={handleValidate}
          disabled={
            isLoading ||
            !code.trim() ||
            !supportedLanguage
          }
          className="gap-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Validating...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              Auto Fix & Validate
            </>
          )}
        </Button>

        {isLoading && (
          <div className="flex flex-col items-center py-8 gap-3">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />

            <p className="text-sm text-muted-foreground">
              Gemini is generating and testing corrections.
            </p>

            <p className="text-xs text-muted-foreground">
              This may take a minute or longer.
              Please wait.
            </p>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-400">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Validation Failed
            </div>

            <p className="text-sm mt-2">{error}</p>
          </div>
        )}

        {result && (
          <div className="space-y-5">
            <div
              className={`rounded-lg border p-4 ${
                result.validated
                  ? "border-green-500/30 bg-green-500/5"
                  : "border-red-500/30 bg-red-500/5"
              }`}
            >
              <div className="flex items-center gap-3">
                {result.validated ? (
                  <CheckCircle2 className="w-7 h-7 text-green-500" />
                ) : (
                  <AlertCircle className="w-7 h-7 text-red-400" />
                )}

                <div>
                  <h3 className="font-semibold">
                    {result.validated
                      ? "Execution Validation Passed"
                      : "Execution Validation Not Passed"}
                  </h3>

                  <p className="text-sm text-muted-foreground">
                    Attempts used: {result.attempt_count}/3
                  </p>
                </div>
              </div>
            </div>

            {/* Validation attempt history */}

            <div className="space-y-3">
              <h3 className="font-semibold text-primary">
                Validation Attempt History
              </h3>

              {result.attempts.map((attempt) => (
                <div
                  key={attempt.attempt}
                  className="rounded-lg border p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {attempt.execution.status === "success" ? (
                        <CheckCircle2 className="w-5 h-5 text-green-500" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-red-400" />
                      )}

                      <span className="font-medium">
                        Attempt {attempt.attempt}
                      </span>
                    </div>

                    <Badge
                      variant={
                        attempt.execution.status === "success"
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {attempt.execution.status}
                    </Badge>
                  </div>

                  <p className="text-sm text-muted-foreground">
                    {attempt.explanation}
                  </p>

                  <pre className="bg-slate-950 rounded-lg p-3 text-sm text-slate-300 whitespace-pre-wrap break-words max-h-60 overflow-auto">
                    {attempt.execution.output || "(No output)"}
                  </pre>

                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {attempt.execution.execution_time}s
                    </span>

                    <span>
                      Exit code: {attempt.execution.exit_code}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Corrected source code */}

            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h3 className="font-semibold text-primary">
                  {result.validated
                    ? "Execution-Validated Code"
                    : "Latest Attempted Correction"}
                </h3>

                <Button
                  onClick={copyCode}
                  variant="outline"
                  className="gap-2"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy Code
                    </>
                  )}
                </Button>
              </div>

              <pre className="bg-secondary/50 rounded-lg p-4 text-sm overflow-auto max-h-96">
                <code>{result.corrected_code}</code>
              </pre>
            </div>

            {/* Final execution output */}

            <div className="rounded-lg border border-slate-700 bg-slate-950 overflow-hidden">
              <div className="flex items-center gap-2 border-b border-slate-700 p-3">
                <Terminal className="w-4 h-4 text-cyan-400" />

                <span className="text-sm text-slate-300">
                  Final Execution Output
                </span>
              </div>

              <pre
                className={`p-4 text-sm whitespace-pre-wrap break-words max-h-80 overflow-auto ${
                  result.validated
                    ? "text-green-400"
                    : "text-red-400"
                }`}
              >
                {result.execution.output || "(No output)"}
              </pre>

              <div className="border-t border-slate-700 p-3 text-xs text-slate-400">
                Exit code: {result.execution.exit_code}
                {" | "}
                Execution time: {result.execution.execution_time}s
              </div>
            </div>

            <div className="rounded-lg border p-4 space-y-2">
              <h3 className="font-semibold text-primary">
                AI Correction Explanation
              </h3>

              <p className="text-sm whitespace-pre-wrap">
                {result.explanation}
              </p>
            </div>

            <CodeComparison
              key={JSON.stringify([
                code,
                language,
                result.corrected_code,
              ])}
              originalCode={code}
              correctedCode={result.corrected_code}
              language={language}
            />

            <p className="text-xs text-muted-foreground">
              Execution validation confirms the program ran
              with the supplied input. It does not guarantee
              complete logical correctness.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
