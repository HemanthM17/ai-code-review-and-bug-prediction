import { DailyUsage } from "@/components/DailyUsage";
import { lazy, Suspense } from "react";
import { ComponentLoader } from "@/components/ComponentLoader";

import { ReviewHistory } from "@/components/ReviewHistory";
import { saveReviewHistory } from "@/services/historyApi";
import { toast } from "sonner";



import { CodeInput } from "@/components/CodeInput";
import { OutputConsole } from "@/components/OutputConsole";
import { Footer } from "@/components/Footer";
import { Navigation } from "@/components/Navigation";
import { Button } from "@/components/ui/button";
import { analyzeCodeAdvanced } from "@/services/advancedAnalysis";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import {
  requestAIFix,
  requestAIReview,
} from "@/services/codeReviewApi";
import { analyzeCode, type AnalysisResult } from "@/utils/codeAnalysis";
import {
  AlertCircle,
  BrainCircuit,
  Check,
  Clock,
  Code2,
  Copy,
  Crown,
  FileCode,
  Loader2,
  Shield,
  Wrench,
  Zap,
} from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

const AnalysisResults = lazy(() =>
  import("@/components/AnalysisResults").then(module => ({
    default: module.AnalysisResults
  }))
);

const Dashboard = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [showResults, setShowResults] = useState(false);
  const [analysisResult, setAnalysisResult] =
    useState<AnalysisResult | null>(null);

  const [currentCode, setCurrentCode] = useState("");
  const [currentLanguage, setCurrentLanguage] = useState("javascript");
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const [aiReview, setAiReview] = useState<string | null>(null);
  const [aiReviewError, setAiReviewError] = useState<string | null>(null);
  const [isAIReviewLoading, setIsAIReviewLoading] = useState(false);

  // Gemini AI Fix states
  const [aiFix, setAiFix] = useState<string | null>(null);
  const [aiFixError, setAiFixError] = useState<string | null>(null);
  const [isAIFixLoading, setIsAIFixLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const codeInputRef = useRef<HTMLDivElement>(null);

  const handleCodeChange = (code: string, language: string) => {
    setCurrentCode(code);
    setCurrentLanguage(language);
  };

  // Analyze code and request Gemini review
  const handleAnalyze = async (
    code: string,
    language: string
  ): Promise<void> => {


    const result = await analyzeCodeAdvanced(code, language);

    // Save a private analysis summary
    if (
      ["python", "java"].includes(language.toLowerCase())
    ) {
      try {
        await saveReviewHistory(result, language);
        setHistoryRefreshKey(prev => prev + 1);

        toast.success("Analysis saved to your history.");

      } catch (error) {

        console.error("History saving failed.");

        toast.error(
          "Analysis completed, but history could not be saved."
        );
      }
    }


    setCurrentCode(code);
    setCurrentLanguage(language);
    setAnalysisResult(result);
    setShowResults(true);

    setAiReview(null);
    setAiReviewError(null);
    setAiFix(null);
    setAiFixError(null);
    setIsCopied(false);

    const normalizedLanguage = language.toLowerCase();

    if (
      normalizedLanguage === "python" ||
      normalizedLanguage === "java"
    ) {
      setIsAIReviewLoading(true);

      try {
        const review = await requestAIReview(
          code,
          normalizedLanguage
        );

        setAiReview(review);
      } catch (error) {
        setAiReviewError(
          error instanceof Error
            ? error.message
            : "Unable to complete AI review."
        );
      } finally {
        setIsAIReviewLoading(false);
      }
    }

    setTimeout(() => {
      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: "smooth",
      });
    }, 100);
  };

  // Generate corrected code using Gemini
  const handleGenerateFix = async () => {
    const language = currentLanguage.toLowerCase();

    if (!currentCode.trim()) {
      setAiFixError("Please provide code before generating a fix.");
      return;
    }

    if (language !== "python" && language !== "java") {
      setAiFixError("Gemini fixes currently support Python and Java only.");
      return;
    }

    setIsAIFixLoading(true);
    setAiFix(null);
    setAiFixError(null);
    setIsCopied(false);

    try {
      const result = await requestAIFix(currentCode, language);
      setAiFix(result);
    } catch (error) {
      setAiFixError(
        error instanceof Error
          ? error.message
          : "Unable to generate the AI fix."
      );
    } finally {
      setIsAIFixLoading(false);
    }
  };

  // Copy Gemini's suggested correction
  const handleCopyFix = async () => {
    if (!aiFix) return;

    try {
      await navigator.clipboard.writeText(aiFix);
      setIsCopied(true);
    } catch {
      setAiFixError("Unable to copy. Please select and copy the text manually.");
    }
  };

  const supportsGemini =
    currentLanguage.toLowerCase() === "python" ||
    currentLanguage.toLowerCase() === "java";



  return (
    <div className="min-h-screen bg-background">
      <Navigation />

      <div className="container py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Welcome back, {profile?.display_name || "Developer"}!
          </h1>

          <p className="text-muted-foreground">
            Analyze your code and get AI-powered insights
          </p>
        </div>

        

<DailyUsage />

        {/* Code input */}
        <Card className="border-border/50 bg-card/50 mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code2 className="h-5 w-5 text-primary" />
              Code Analysis
            </CardTitle>

            <CardDescription>
              Paste your code below to analyze bugs, security issues,
              and improvement opportunities.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <div ref={codeInputRef}>
              <CodeInput
                onAnalyze={handleAnalyze}
                onCodeChange={handleCodeChange}
                demoCode=""
                demoLanguage=""
              />
            </div>
          </CardContent>
        </Card>

{currentCode.trim() && (
  <OutputConsole
    key={JSON.stringify([currentLanguage, currentCode])}
    code={currentCode}
    language={currentLanguage}
  />
)}
        {/* Analysis results */}
        {showResults && analysisResult && (
          <>
            <Suspense fallback={<ComponentLoader message="Loading analysis results..." />}>
  <AnalysisResults
              result={analysisResult}
              code={currentCode}
              language={currentLanguage}
            />
</Suspense>

            {supportsGemini && (
              <>
                {/* Gemini AI Review */}
                <Card className="border-primary/30 bg-card/50 mt-8">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <BrainCircuit className="h-5 w-5 text-primary" />
                      Gemini AI Code Review
                    </CardTitle>

                    <CardDescription>
                      Detailed code review, bug detection, security
                      analysis and improvement suggestions.
                    </CardDescription>
                  </CardHeader>

                  <CardContent>
                    {isAIReviewLoading && (
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Gemini is reviewing your code. Please wait...
                      </div>
                    )}

                    {aiReviewError && (
                      <div className="flex items-start gap-3 text-destructive">
                        <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />

                        <div>
                          <p className="font-medium">
                            AI review could not be completed
                          </p>

                          <p className="text-sm mt-1">
                            {aiReviewError}
                          </p>
                        </div>
                      </div>
                    )}

                    {aiReview && (
                      <div className="whitespace-pre-wrap break-words text-sm leading-7 text-foreground">
                        {aiReview}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Gemini AI Fix Generator */}
                <Card className="border-primary/30 bg-card/50 mt-8">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Wrench className="h-5 w-5 text-primary" />
                      Gemini AI Fix Generator
                    </CardTitle>

                    <CardDescription>
                      Let Gemini identify bugs and generate a corrected
                      version of your Python or Java code.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-5">
                    <Button
                      onClick={handleGenerateFix}
                      disabled={isAIFixLoading || !currentCode.trim()}
                      className="w-full sm:w-auto"
                    >
                      {isAIFixLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Generating Fix...
                        </>
                      ) : (
                        <>
                          <Wrench className="h-4 w-4 mr-2" />
                          Generate AI Fix
                        </>
                      )}
                    </Button>

                    {isAIFixLoading && (
                      <p className="text-sm text-muted-foreground">
                        Gemini is examining your code and preparing
                        corrections. Please wait...
                      </p>
                    )}

                    {aiFixError && (
                      <div className="flex items-start gap-3 text-destructive">
                        <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" />

                        <p className="text-sm">{aiFixError}</p>
                      </div>
                    )}

                    {aiFix && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="font-semibold text-foreground">
                            Gemini's Suggested Corrections
                          </h3>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={handleCopyFix}
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-4 w-4 mr-2" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4 mr-2" />
                                Copy Fix
                              </>
                            )}
                          </Button>
                        </div>

                        <div className="rounded-lg border border-border bg-muted/40 p-4 max-h-[650px] overflow-auto">
                          <pre className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground font-mono">
                            {aiFix}
                          </pre>
                        </div>

                        <p className="text-xs text-muted-foreground">
                          Review the generated code carefully and test it
                          before using it in your project. Gemini does not
                          automatically execute or verify these corrections.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}
      </div>

      
<div className="container pb-8">
  <ReviewHistory refreshKey={historyRefreshKey} />
</div>

<Footer />
    </div>
  );
};

export default Dashboard;
