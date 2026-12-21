import { MaintainabilityAnalysis } from "./MaintainabilityAnalysis";

import {
  AlertCircle,
  CheckCircle2,
  Info,
  Bug,
  Shield,
  Gauge,
  Brain,
  User,
  Sparkles,
  HelpCircle,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import type {
  AnalysisResult,
  Issue,
} from "@/utils/codeAnalysis";

import { analyzeCICD } from "@/utils/cicdAnalysis";

import { ComplexityChart } from "./ComplexityChart";
import { CICDAnalysis } from "./CICDAnalysis";
import { AIFixSuggestions } from "./AIFixSuggestions";
import { ShareResults } from "./ShareResults";

import { useMemo } from "react";
import type { ElementType } from "react";

// ==========================================
// INTERFACES
// ==========================================

interface Recommendation {
  title: string;
  description: string;
  priority: "High" | "Medium" | "Low";
  example?: string;
}

interface AnalysisResultsProps {
  result: AnalysisResult;
  code?: string;
  language?: string;
}

interface MetricCardProps {
  icon: ElementType;
  label: string;
  value: string | number;
  color: string;
  tooltip: string;
}

// ==========================================
// ANALYSIS STATUS
// ==========================================

function isPartialAnalysis(issues: Issue[]): boolean {
  return issues.some((issue) =>
    [
      "Static Analysis Incomplete",
      "Advanced Analysis Unavailable",
      "Advanced Metrics Unavailable",
      "Java Compilation Failed",
    ].includes(issue.title)
  );
}

// ==========================================
// PERSONALIZED RECOMMENDATIONS
// ==========================================

function generateRecommendations(
  result: AnalysisResult,
  language: string
): Recommendation[] {

  const recommendations: Recommendation[] = [];

  const { issues, metrics, score } = result;

  const normalizedLanguage = language.toLowerCase();

  const partial = isPartialAnalysis(issues);

  const hasCritical = issues.some(
    (issue) => issue.type === "critical"
  );

  const hasCredentials = issues.some(
    (issue) =>
      /credential|password|hardcoded.secret|b105|b106|b107/i.test(
        issue.title
      )
  );

  const hasSecurityIssues = issues.some(
    (issue) =>
      /security|semgrep|sql injection|unsafe eval|weak crypto/i.test(
        issue.title
      )
  );

  if (partial) {
    recommendations.push({
      title: "Complete the Analysis",
      description:
        "Some analysis checks could not be completed. Resolve syntax errors or check backend availability before relying on the results.",
      priority: "High",
    });
  }

  if (hasCritical) {
    recommendations.push({
      title: "Resolve Critical Issues",
      description:
        "Review critical findings before deployment. These may include compilation errors, runtime bugs or security vulnerabilities.",
      priority: "High",
      example:
        "Correct the reported issues and analyze the code again.",
    });
  }

  if (hasCredentials) {
    recommendations.push({
      title: "Protect Sensitive Credentials",
      description:
        "Avoid storing passwords, API keys or other credentials directly in source code.",
      priority: "High",
      example:
        normalizedLanguage === "python"
          ? 'password = os.environ.get("DB_PASSWORD")'
          : normalizedLanguage === "java"
          ? 'String password = System.getenv("DB_PASSWORD");'
          : "Load credentials from environment variables.",
    });
  }

  if (hasSecurityIssues) {
    recommendations.push({
      title: "Review Security Findings",
      description:
        "Investigate the reported security patterns and verify whether they introduce vulnerabilities in the actual application.",
      priority: "High",
      example:
        "Validate untrusted inputs and use appropriate security controls.",
    });
  }

  if (metrics.complexity > 15) {
    recommendations.push({
      title: "Reduce Code Complexity",
      description:
        `The reported complexity is ${metrics.complexity}. Consider simplifying complex conditions and separating responsibilities.`,
      priority: "Medium",
      example:
        "Extract complex logic into smaller, focused functions.",
    });
  }

  if (
    (metrics.longestFunction ?? 0) > 60 ||
    issues.some((issue) =>
      /long function/i.test(issue.title)
    )
  ) {
    recommendations.push({
      title: "Break Down Large Functions",
      description:
        "Review long functions or methods and separate independent responsibilities where appropriate.",
      priority: "Medium",
      example:
        "Separate validation, processing and output logic.",
    });
  }

  const needsDocs = issues.some(
    (issue) => /documentation/i.test(issue.title)
  );

  if (needsDocs && metrics.functions > 3) {
    recommendations.push({
      title: "Improve Documentation",
      description:
        "Document complex behavior, important assumptions and public interfaces where necessary.",
      priority: "Medium",
      example:
        normalizedLanguage === "python"
          ? "Use meaningful Python docstrings."
          : normalizedLanguage === "java"
          ? "Use Javadoc for public methods where useful."
          : "Document important functions and interfaces.",
    });
  }

  const hasConsole = issues.some(
    (issue) => /console statements/i.test(issue.title)
  );

  if (hasConsole) {
    recommendations.push({
      title: "Review Debug Statements",
      description:
        "Check whether debug output is necessary and ensure sensitive information is not exposed.",
      priority: "Medium",
      example:
        "Use appropriate application logging.",
    });
  }

  const hasTodos = issues.some(
    (issue) => /TODO|FIXME/i.test(issue.title)
  );

  if (hasTodos) {
    recommendations.push({
      title: "Track Pending Tasks",
      description:
        "Review TODO and FIXME comments. Complete unfinished work or track it in your issue management system.",
      priority: "Low",
    });
  }

  if (
    score >= 80 &&
    !partial &&
    recommendations.length < 3
  ) {
    recommendations.push({
      title: "Maintain Code Quality",
      description:
        "The current analysis reports relatively few quality concerns. Continue using automated checks and regular testing.",
      priority: "Low",
      example:
        normalizedLanguage === "python"
          ? "Use Ruff, Bandit and automated tests."
          : normalizedLanguage === "java"
          ? "Use javac, PMD, Semgrep and automated tests."
          : "Use language-specific linting and testing tools.",
    });
  }

  if (recommendations.length < 5) {
    recommendations.push({
      title: "Write Unit Tests",
      description:
        "Test expected behavior, invalid inputs and edge cases. Static analysis alone cannot verify program correctness.",
      priority: "Low",
      example:
        normalizedLanguage === "python"
          ? "Use pytest or unittest."
          : normalizedLanguage === "java"
          ? "Use JUnit for Java unit testing."
          : "Use a suitable automated testing framework.",
    });
  }

  return recommendations.slice(0, 5);
}

// ==========================================
// MAIN ANALYSIS RESULTS COMPONENT
// ==========================================

export const AnalysisResults = ({
  result,
  code = "",
  language = "javascript",
}: AnalysisResultsProps) => {

  const {
    score,
    issues,
    metrics,
  } = result;

  const partial = isPartialAnalysis(issues);

  const normalizedLanguage = language.toLowerCase();

  const hasAdvancedMetrics =
    metrics.metricsSource === "Python AST + tokenize" ||
    metrics.metricsSource === "Tree-sitter Java";

  const cicdResult = useMemo(
    () => analyzeCICD(code),
    [code]
  );

  const issueBreakdown = useMemo(
    () => ({
      critical: issues.filter(
        (issue) => issue.type === "critical"
      ).length,

      warning: issues.filter(
        (issue) => issue.type === "warning"
      ).length,

      info: issues.filter(
        (issue) => issue.type === "info"
      ).length,
    }),
    [issues]
  );

  const recommendations = useMemo(
    () => generateRecommendations(result, language),
    [result, language]
  );

  const getScoreColor = (value: number) => {
    if (value >= 80) return "text-success";
    if (value >= 60) return "text-warning";
    return "text-destructive";
  };

  const getScoreLabel = (value: number) => {
    if (value >= 80) return "Excellent";
    if (value >= 60) return "Good";
    if (value >= 40) return "Fair";
    return "Needs Improvement";
  };

  return (
    <section className="container mx-auto px-4 py-16 space-y-8 animate-slide-up">

      <MaintainabilityAnalysis result={result} />

      {/* ==================================
          PARTIAL ANALYSIS STATUS
      ================================== */}

      {partial && (

        <Card className="border-warning/50">

          <CardContent className="pt-6">

            <div className="flex items-start gap-3">

              <AlertCircle className="w-6 h-6 text-warning flex-shrink-0" />

              <div>

                <h3 className="font-semibold">
                  Partial Analysis
                </h3>

                <p className="text-sm text-muted-foreground">
                  Some analysis checks could not be
                  completed. The quality score is
                  provisional.
                </p>

              </div>

            </div>

          </CardContent>

        </Card>

      )}

      {/* ==================================
          QUALITY SCORE AND METRICS
      ================================== */}

      <Card className="card-gradient">

        <CardHeader>

          <CardTitle className="flex items-center gap-2">

            <Gauge className="w-6 h-6" />

            Code Quality Analysis

          </CardTitle>

          <CardDescription>
            Static analysis findings and code metrics
          </CardDescription>

        </CardHeader>

        <CardContent className="space-y-6">

          <div className="flex items-center justify-between">

            <span className="text-muted-foreground">
              {partial
                ? "Provisional Quality Score"
                : "Quality Score"}
            </span>

            <span
              className={`text-5xl font-bold ${getScoreColor(score)}`}
            >
              {score}
              <span className="text-xl text-muted-foreground">
                /100
              </span>
            </span>

          </div>

          <Progress
            value={score}
            className="h-3"
          />

          <p className="text-sm text-muted-foreground">

            {getScoreLabel(score)} -{" "}

            {score >= 80 &&
              "Few quality concerns were reported."}

            {score >= 60 &&
              score < 80 &&
              "Good code quality with room for improvement."}

            {score >= 40 &&
              score < 60 &&
              "Review the reported issues."}

            {score < 40 &&
              "The reported issues require significant attention."}

          </p>

          <p className="text-xs text-muted-foreground">
            This score is a heuristic assessment, not
            proof that the code is correct or secure.
          </p>

          {/* CODE METRICS */}

          <div className="pt-4 border-t border-border/50">

            <div className="flex items-center justify-between flex-wrap gap-2 mb-4">

              <h3 className="font-semibold">
                Code Metrics
              </h3>

              <Badge variant="outline">
                {metrics.metricsSource ?? "Local estimate"}
              </Badge>

            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">

              <MetricCard
                icon={Gauge}
                label="Total Lines"
                value={metrics.linesOfCode}
                color="text-primary"
                tooltip="Total physical lines, including code, comments and blank lines."
              />

              <MetricCard
                icon={Bug}
                label={
                  hasAdvancedMetrics
                    ? "Maximum Complexity"
                    : "Estimated Complexity"
                }
                value={metrics.complexity}
                color={
                  metrics.complexity > 10
                    ? "text-warning"
                    : "text-success"
                }
                tooltip={
                  hasAdvancedMetrics
                    ? "Maximum syntax-based decision complexity among measured scopes."
                    : "Approximate complexity calculated by the local analyzer."
                }
              />

              <MetricCard
                icon={CheckCircle2}
                label={
                  normalizedLanguage === "java"
                    ? "Methods / Constructors"
                    : "Functions"
                }
                value={metrics.functions}
                color="text-info"
                tooltip="Number of detected function, method or constructor declarations."
              />

              <MetricCard
                icon={Info}
                label="Code Lines"
                value={metrics.codeLines}
                color="text-muted-foreground"
                tooltip="Physical lines containing source code."
              />

              <MetricCard
                icon={Shield}
                label="Comment Lines"
                value={metrics.commentLines}
                color="text-success"
                tooltip="Lines classified as comment-only lines by the analyzer."
              />

              <MetricCard
                icon={Gauge}
                label={
                  normalizedLanguage === "java"
                    ? "Type Declarations"
                    : "Classes"
                }
                value={metrics.classes}
                color="text-primary"
                tooltip="Detected classes and, for advanced Java metrics, interfaces, enums, records and annotation types."
              />

              <MetricCard
                icon={Info}
                label="Blank Lines"
                value={metrics.blankLines}
                color="text-muted-foreground"
                tooltip="Number of blank physical lines."
              />

              {metrics.averageComplexity !== undefined && (

                <MetricCard
                  icon={Gauge}
                  label="Average Complexity"
                  value={metrics.averageComplexity.toFixed(2)}
                  color="text-primary"
                  tooltip="Average complexity of measured functions or methods."
                />

              )}

              {metrics.totalFunctionComplexity !== undefined && (

                <MetricCard
                  icon={Bug}
                  label="Total Function Complexity"
                  value={metrics.totalFunctionComplexity}
                  color="text-info"
                  tooltip="Combined complexity of measured functions or methods."
                />

              )}

              {metrics.longestFunction !== undefined && (

                <MetricCard
                  icon={CheckCircle2}
                  label={
                    normalizedLanguage === "java"
                      ? "Longest Method"
                      : "Longest Function"
                  }
                  value={`${metrics.longestFunction} lines`}
                  color={
                    metrics.longestFunction > 60
                      ? "text-warning"
                      : "text-primary"
                  }
                  tooltip="Physical line span of the longest detected function or method."
                />

              )}

            </div>

          </div>

        </CardContent>

      </Card>

      {/* ==================================
          DETECTED ISSUES
      ================================== */}

      {issues.length > 0 ? (

        <div className="space-y-4">

          <h3 className="text-2xl font-bold flex items-center gap-2">

            <AlertCircle className="w-6 h-6" />

            Detected Issues ({issues.length})

          </h3>

          <div className="grid grid-cols-3 gap-3">

            <div className="p-4 rounded-lg border border-destructive/30 text-center">

              <div className="text-2xl font-bold text-destructive">
                {issueBreakdown.critical}
              </div>

              <div className="text-sm text-muted-foreground">
                Critical
              </div>

            </div>

            <div className="p-4 rounded-lg border border-warning/30 text-center">

              <div className="text-2xl font-bold text-warning">
                {issueBreakdown.warning}
              </div>

              <div className="text-sm text-muted-foreground">
                Warnings
              </div>

            </div>

            <div className="p-4 rounded-lg border border-info/30 text-center">

              <div className="text-2xl font-bold text-info">
                {issueBreakdown.info}
              </div>

              <div className="text-sm text-muted-foreground">
                Information
              </div>

            </div>

          </div>

          <div className="space-y-4">

            {issues.map((issue, index) => (

              <IssueCard
                key={index}
                issue={issue}
              />

            ))}

          </div>

        </div>

      ) : (

        <Card className="card-gradient border-success/50">

          <CardContent className="py-12 text-center">

            <CheckCircle2 className="w-16 h-16 text-success mx-auto mb-4" />

            <h3 className="text-2xl font-bold mb-2">
              No Issues Detected
            </h3>

            <p className="text-muted-foreground">
              The completed checks did not report any
              issues. Continue testing before deployment.
            </p>

          </CardContent>

        </Card>

      )}

      {/* ==================================
          PERSONALIZED RECOMMENDATIONS
      ================================== */}

      <Card className="card-gradient border-success/30">

        <CardHeader>

          <CardTitle className="flex items-center gap-2">

            <CheckCircle2 className="w-6 h-6 text-success" />

            Personalized Recommendations

          </CardTitle>

          <CardDescription>
            Suggested improvements based on your code
            analysis
          </CardDescription>

        </CardHeader>

        <CardContent>

          <div className="space-y-4">

            {recommendations.map((recommendation, index) => (

              <div
                key={index}
                className="flex items-start gap-3 p-4 rounded-lg bg-background/50 border border-border/50 hover:border-primary/30 transition-colors"
              >

                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">

                  <span className="text-primary font-bold text-sm">
                    {index + 1}
                  </span>

                </div>

                <div className="flex-1 space-y-2 min-w-0">

                  <div className="flex items-center gap-2 flex-wrap">

                    <p className="font-semibold">
                      {recommendation.title}
                    </p>

                    <Badge
                      variant="outline"
                      className="text-xs"
                    >
                      {recommendation.priority}
                    </Badge>

                  </div>

                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {recommendation.description}
                  </p>

                  {recommendation.example && (

                    <div className="mt-2 p-3 bg-secondary/50 rounded border border-border/30">

                      <p className="text-xs font-mono text-muted-foreground break-words">
                        {recommendation.example}
                      </p>

                    </div>

                  )}

                </div>

              </div>

            ))}

          </div>

        </CardContent>

      </Card>

      {/* ==================================
          COMPLEXITY VISUALIZATION
      ================================== */}

      <ComplexityChart
        metrics={metrics}
        issueBreakdown={issueBreakdown}
      />

      {/* ==================================
          CI/CD PIPELINE ANALYSIS
      ================================== */}

      {cicdResult.detected && (

        <CICDAnalysis result={cicdResult} />

      )}

      {/* ==================================
          AI FIX SUGGESTIONS
      ================================== */}

      <AIFixSuggestions
        code={code}
        language={language}
        issues={issues}
      />

      {/* ==================================
          SHARE AND COLLABORATION
      ================================== */}

      <ShareResults
        result={result}
        cicdResult={cicdResult}
      />

    </section>
  );
};

// ==========================================
// ISSUE CARD COMPONENT
// ==========================================

const IssueCard = ({ issue }: { issue: Issue }) => {

  const getIcon = () => {

    switch (issue.type) {

      case "critical":
        return (
          <AlertCircle className="w-5 h-5 text-destructive" />
        );

      case "warning":
        return (
          <Info className="w-5 h-5 text-warning" />
        );

      case "info":
        return (
          <Info className="w-5 h-5 text-info" />
        );

    }
  };

  const getBorderColor = () => {

    switch (issue.type) {

      case "critical":
        return "border-destructive/50";

      case "warning":
        return "border-warning/50";

      case "info":
        return "border-info/50";

    }
  };

  return (

    <Card className={`card-gradient ${getBorderColor()}`}>

      <CardContent className="pt-6">

        <div className="space-y-4">

          <div className="flex items-start justify-between gap-4 flex-wrap">

            <div className="flex items-start gap-3 flex-1">

              <div className="flex-shrink-0">
                {getIcon()}
              </div>

              <div className="flex-1 space-y-1">

                <div className="flex items-center gap-2 flex-wrap">

                  <h4 className="font-semibold">
                    {issue.title}
                  </h4>

                  {issue.source && (

                    <Badge
                      variant="outline"
                      className="text-xs"
                    >
                      {issue.source}
                    </Badge>

                  )}

                  {issue.line !== undefined && (

                    <Badge
                      variant="outline"
                      className="text-xs"
                    >
                      Line {issue.line}
                    </Badge>

                  )}

                </div>

                <p className="text-sm text-muted-foreground">
                  {issue.description}
                </p>

              </div>

            </div>

            <Badge
              variant={
                issue.type === "critical"
                  ? "destructive"
                  : issue.type === "warning"
                  ? "secondary"
                  : "default"
              }
            >
              {issue.type.toUpperCase()}
            </Badge>

          </div>

          <div className="p-4 bg-secondary/30 rounded-lg border border-border/30 space-y-2">

            <div className="flex items-center gap-2 mb-2">

              <Sparkles className="w-4 h-4 text-primary" />

              <span className="font-semibold text-sm text-primary">
                How to Fix This
              </span>

            </div>

            <p className="text-sm leading-relaxed text-muted-foreground">
              {issue.suggestion}
            </p>

          </div>

        </div>

      </CardContent>

    </Card>

  );
};

// ==========================================
// METRIC CARD COMPONENT
// ==========================================

const MetricCard = ({
  icon: Icon,
  label,
  value,
  color,
  tooltip,
}: MetricCardProps) => (

  <TooltipProvider>

    <Tooltip>

      <TooltipTrigger asChild>

        <div className="flex flex-col items-center text-center p-4 rounded-lg bg-secondary/30 border border-border/30 cursor-help hover:bg-secondary/50 transition-colors">

          <div className="flex items-center gap-1 mb-2">

            <Icon className={`w-6 h-6 ${color}`} />

            <HelpCircle className="w-3 h-3 text-muted-foreground" />

          </div>

          <div className="text-2xl font-bold">
            {value}
          </div>

          <div className="text-xs text-muted-foreground">
            {label}
          </div>

        </div>

      </TooltipTrigger>

      <TooltipContent className="max-w-xs">

        <p className="text-sm">
          {tooltip}
        </p>

      </TooltipContent>

    </Tooltip>

  </TooltipProvider>

);
