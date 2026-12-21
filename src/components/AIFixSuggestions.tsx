import { AutoFixValidation } from "@/components/AutoFixValidation";
import { CodeComparison } from "@/components/CodeComparison";
import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Loader2,
  Copy,
  Check,
  Wand2,
  AlertCircle,
} from "lucide-react";
import { requestAIFix } from "@/services/codeReviewApi";
import { toast } from "@/hooks/use-toast";
import type { Issue } from "@/utils/codeAnalysis";

interface AIFixSuggestionsProps {
  code: string;
  language: string;
  issues: Issue[];
}

export const AIFixSuggestions = ({
  code,
  language,
  issues,
}: AIFixSuggestionsProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [fullCorrectedCode, setFullCorrectedCode] = useState("");
  const [explanation, setExplanation] = useState("");
  const [error, setError] = useState("");
  const [copiedFull, setCopiedFull] = useState(false);

  const supportedLanguage = ["python", "java"].includes(
    language.toLowerCase()
  );

  useEffect(() => {
    setFullCorrectedCode("");
    setExplanation("");
    setError("");
    setCopiedFull(false);
  }, [code, language]);

  const generateFixes = async () => {
    if (!code.trim()) {
      toast({
        title: "No code provided",
        description: "Please enter your source code.",
        variant: "destructive",
      });
      return;
    }

    if (!supportedLanguage) {
      setError("Gemini fixes currently support Python and Java.");
      return;
    }

    setIsLoading(true);
    setFullCorrectedCode("");
    setExplanation("");
    setError("");

    try {
      const result = await requestAIFix(code, language);

      const codeMatch = result.match(
        /```(?:[\w+#.-]+)?[ \t]*\r?\n([\s\S]*?)```/
      );

      if (codeMatch) {
        setFullCorrectedCode(codeMatch[1].trim());
        setExplanation(
          result.replace(codeMatch[0], "").trim()
        );
      } else {
        setExplanation(result);
      }

      toast({
        title: "Gemini Analysis Complete",
        description: "AI fix suggestions generated successfully.",
      });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to generate AI fixes.";

      setError(message);

      toast({
        title: "Failed to generate fixes",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyFullCode = async () => {
    try {
      await navigator.clipboard.writeText(fullCorrectedCode);
      setCopiedFull(true);

      setTimeout(() => setCopiedFull(false), 2000);

      toast({
        title: "Code copied!",
        description: "Corrected code copied to clipboard.",
      });
    } catch {
      toast({
        title: "Copy failed",
        description: "Please copy the code manually.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="card-gradient border-primary/20">
      <CardHeader>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Wand2 className="w-8 h-8 text-primary" />

            <div>
              <CardTitle>AI-Powered Fix Suggestions</CardTitle>

              <CardDescription>
                Intelligent code fixes powered by Google Gemini
              </CardDescription>

              <div className="flex gap-2 mt-2">
                <Badge variant="outline">
                  Gemini AI
                </Badge>

                <Badge variant="secondary">
                  {issues.length} detected issues
                </Badge>
              </div>
            </div>
          </div>

          <Button
            onClick={generateFixes}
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
                Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Fixes
              </>
            )}
          </Button>
        </div>
      </CardHeader>
{supportedLanguage && code.trim() && (
  <AutoFixValidation
    key={JSON.stringify([language, code])}
    code={code}
    language={language}
  />
)}

      <CardContent className="space-y-6">
        {!supportedLanguage && (
          <p className="text-sm text-muted-foreground">
            Gemini fix generation currently supports Python and Java.
          </p>
        )}

        {isLoading && (
          <div className="flex flex-col items-center justify-center py-12 space-y-4">
            <Loader2 className="w-12 h-12 animate-spin text-primary" />

            <p className="text-muted-foreground">
              Gemini is analyzing your code and generating fixes...
            </p>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-lg border border-destructive/30 bg-destructive/10">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="w-5 h-5" />
              <h3 className="font-semibold">
                Fix Generation Failed
              </h3>
            </div>

            <p className="text-sm mt-2">{error}</p>
          </div>
        )}

        {!isLoading &&
          !fullCorrectedCode &&
          !explanation &&
          !error &&
          supportedLanguage && (
            <div className="text-center py-8 text-muted-foreground">
              <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-50" />

              <p>
                Click "Generate Fixes" to get AI-powered suggestions.
              </p>

              <p className="text-sm mt-2">
                Gemini will identify bugs, suggest improvements,
                and explain the recommended changes.
              </p>
            </div>
          )}

        {fullCorrectedCode && (
          <div className="p-4 rounded-lg bg-primary/5 border-2 border-primary/30 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <Sparkles className="w-6 h-6 text-primary" />

                <h3 className="text-lg font-bold text-primary">
                  Complete Corrected Code
                </h3>
              </div>

              <Button
                onClick={copyFullCode}
                className="gap-2"
                variant={copiedFull ? "outline" : "default"}
              >
                {copiedFull ? (
                  <>
                    <Check className="w-4 h-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copy Full Code
                  </>
                )}
              </Button>
            </div>

            <p className="text-sm text-muted-foreground">
              Review and test the AI-generated code before replacing
              your original code.
            </p>

            <pre className="p-4 bg-secondary/50 rounded-lg overflow-x-auto text-sm max-h-96 overflow-y-auto">
              <code>{fullCorrectedCode}</code>
            </pre>
          </div>
        )}

{fullCorrectedCode && !isLoading && (
  <CodeComparison
    key={JSON.stringify([language, code, fullCorrectedCode])}
    originalCode={code}
    correctedCode={fullCorrectedCode}
    language={language}
  />
)}
        {explanation && (
          <div className="p-4 rounded-lg bg-background/50 border border-border/50 space-y-4">
            <h3 className="text-lg font-semibold text-primary">
              Gemini Analysis and Fix Explanations
            </h3>

            <pre className="whitespace-pre-wrap break-words text-sm leading-relaxed font-sans">
              {explanation}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
