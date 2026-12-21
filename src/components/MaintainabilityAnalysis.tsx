
import {
  Activity,
  CheckCircle2,
  AlertCircle,
  Info,
  FileCode,
  ShieldCheck,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import type { AnalysisResult } from "@/utils/codeAnalysis";

interface MaintainabilityProps {
  result: AnalysisResult;
}

export const MaintainabilityAnalysis = ({
  result,
}: MaintainabilityProps) => {

  const { metrics, issues } = result;

  const advanced =
    metrics.metricsSource === "Python AST + tokenize" ||
    metrics.metricsSource === "Tree-sitter Java";

  const partial = issues.some((issue) =>
    [
      "Static Analysis Incomplete",
      "Advanced Analysis Unavailable",
      "Advanced Metrics Unavailable",
      "Java Compilation Failed",
    ].includes(issue.title)
  );

  const critical = issues.filter(
    (issue) => issue.type === "critical"
  ).length;

  const warnings = issues.filter(
    (issue) => issue.type === "warning"
  ).length;

  const complexity = metrics.complexity;

  const longest = metrics.longestFunction;

  const complexityLevel = !advanced
    ? "Estimated"
    : complexity === 0
    ? "Not measured"
    : complexity <= 5
    ? "Low"
    : complexity <= 10
    ? "Moderate"
    : complexity <= 15
    ? "High"
    : "Very High";

  const lengthLevel =
    !advanced || longest === undefined
      ? "Not measured"
      : longest === 0
      ? "Not applicable"
      : longest <= 30
      ? "Short"
      : longest <= 60
      ? "Moderate"
      : longest <= 100
      ? "Long"
      : "Very Long";

  const checks = [
    {
      title: "Control-flow Complexity",
      value: complexityLevel,
      description: advanced
        ? `Maximum measured complexity: ${complexity}`
        : `Local complexity estimate: ${complexity}`,
      icon: Activity,
      color: !advanced || complexity === 0
        ? "text-muted-foreground"
        : complexity <= 5
        ? "text-success"
        : complexity <= 10
        ? "text-info"
        : "text-warning",
    },
    {
      title: "Function / Method Length",
      value: lengthLevel,
      description:
        advanced && longest !== undefined
          ? `Longest function or method: ${longest} lines`
          : "Syntax-based length metrics unavailable.",
      icon: FileCode,
      color:
        !advanced || longest === undefined || longest === 0
          ? "text-muted-foreground"
          : longest <= 30
          ? "text-success"
          : longest <= 60
          ? "text-info"
          : "text-warning",
    },
    {
      title: "Static Analysis",
      value: partial || !advanced
        ? "Limited assessment"
        : critical > 0
        ? "Critical findings"
        : warnings > 0
        ? "Warnings found"
        : issues.length > 0
        ? "Informational findings"
        : "No findings",
      description:
        `${critical} critical and ${warnings} warning findings reported.`,
      icon: ShieldCheck,
      color:
        critical > 0
          ? "text-destructive"
          : partial || !advanced || warnings > 0
          ? "text-warning"
          : "text-success",
    },
    {
      title: "Documentation",
      value: "Not assessed",
      description:
        `${metrics.commentLines} comment-only lines reported. Comment count alone cannot establish documentation quality.`,
      icon: Info,
      color: "text-muted-foreground",
    },
    {
      title: "Test Coverage",
      value: "Not measured",
      description:
        "Requires automated tests and coverage reports.",
      icon: Info,
      color: "text-muted-foreground",
    },
  ];

  return (
    <Card className="card-gradient border-primary/20">

      <CardHeader>

        <div className="flex items-center justify-between flex-wrap gap-3">

          <div className="flex items-center gap-3">

            <Activity className="w-8 h-8 text-primary" />

            <div>
              <CardTitle>
                Code Maintainability Analysis
              </CardTitle>

              <CardDescription>
                Assessment based on code metrics and analysis findings
              </CardDescription>
            </div>

          </div>

          <Badge variant="outline">
            {metrics.metricsSource ?? "Local estimate"}
          </Badge>

        </div>

      </CardHeader>

      <CardContent className="space-y-4">

        {(!advanced || partial) && (
          <div className="flex items-start gap-3 p-4 rounded-lg border border-warning/30 bg-warning/5">

            <AlertCircle className="w-5 h-5 text-warning flex-shrink-0" />

            <p className="text-sm text-muted-foreground">
              This assessment is limited because some
              syntax-based metrics or analysis checks
              are unavailable.
            </p>

          </div>
        )}

        {checks.map((check) => {

          const Icon = check.icon;

          return (
            <div
              key={check.title}
              className="flex items-start gap-3 p-4 rounded-lg bg-background/50 border border-border/50"
            >

              <Icon
                className={`w-6 h-6 mt-1 flex-shrink-0 ${check.color}`}
              />

              <div className="flex-1 min-w-0">

                <div className="flex items-center justify-between flex-wrap gap-2">

                  <h4 className="font-semibold">
                    {check.title}
                  </h4>

                  <Badge
                    variant="outline"
                    className={check.color}
                  >
                    {check.value}
                  </Badge>

                </div>

                <p className="text-sm text-muted-foreground mt-2">
                  {check.description}
                </p>

              </div>

            </div>
          );
        })}

        <div className="flex items-start gap-3 p-4 rounded-lg bg-primary/5 border border-primary/20">

          <CheckCircle2 className="w-5 h-5 text-primary flex-shrink-0" />

          <p className="text-sm text-muted-foreground">
            Complexity and length categories are advisory
            thresholds. They do not guarantee correctness,
            security or overall maintainability.
          </p>

        </div>

      </CardContent>

    </Card>
  );
};
