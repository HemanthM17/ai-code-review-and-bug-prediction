
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

import {
  Activity,
  TrendingUp,
  PieChart as PieChartIcon,
  Info,
} from "lucide-react";

import type { CodeMetrics } from "@/utils/codeAnalysis";

interface ComplexityChartProps {
  metrics: CodeMetrics;
  issueBreakdown: {
    critical: number;
    warning: number;
    info: number;
  };
}

export const ComplexityChart = ({
  metrics,
  issueBreakdown,
}: ComplexityChartProps) => {

  const advanced =
    metrics.metricsSource === "Python AST + tokenize" ||
    metrics.metricsSource === "Tree-sitter Java";

  const compositionData = [
    {
      name: "Code",
      lines: metrics.codeLines,
      color: "hsl(var(--primary))",
    },
    {
      name: "Comments",
      lines: metrics.commentLines,
      color: "hsl(var(--success))",
    },
    {
      name: "Blank",
      lines: metrics.blankLines,
      color: "hsl(var(--muted-foreground))",
    },
  ];

  const complexityData = [
    {
      name: "Maximum",
      value: metrics.complexity,
      color: "hsl(var(--primary))",
    },
    {
      name: "Average",
      value: metrics.averageComplexity ?? 0,
      color: "hsl(var(--success))",
    },
    {
      name: "Total",
      value: metrics.totalFunctionComplexity ?? 0,
      color: "hsl(var(--info))",
    },
  ];

  const issueData = [
    {
      name: "Critical",
      value: issueBreakdown.critical,
      color: "hsl(var(--destructive))",
    },
    {
      name: "Warnings",
      value: issueBreakdown.warning,
      color: "hsl(var(--warning))",
    },
    {
      name: "Information",
      value: issueBreakdown.info,
      color: "hsl(var(--info))",
    },
  ].filter((item) => item.value > 0);

  const totalIssues =
    issueBreakdown.critical +
    issueBreakdown.warning +
    issueBreakdown.info;

  const getComplexityLevel = (value: number) => {

    if (!advanced) {
      return {
        label: "Local estimate",
        color: "text-muted-foreground",
      };
    }

    if (value === 0) {
      return {
        label: "Not measured",
        color: "text-muted-foreground",
      };
    }

    if (value <= 5) {
      return {
        label: "Low",
        color: "text-success",
      };
    }

    if (value <= 10) {
      return {
        label: "Moderate",
        color: "text-info",
      };
    }

    if (value <= 15) {
      return {
        label: "High",
        color: "text-warning",
      };
    }

    return {
      label: "Very High",
      color: "text-destructive",
    };
  };

  const complexityLevel = getComplexityLevel(
    metrics.complexity
  );

  const tooltipStyle = {
    backgroundColor: "hsl(var(--card))",
    border: "1px solid hsl(var(--border))",
    borderRadius: "8px",
    color: "hsl(var(--foreground))",
  };

  return (
    <Card className="card-gradient border-primary/20">

      <CardHeader>

        <div className="flex items-center justify-between flex-wrap gap-3">

          <div>

            <CardTitle className="flex items-center gap-2">

              <Activity className="w-6 h-6 text-primary" />

              Code Metrics Visualization

            </CardTitle>

            <CardDescription>
              Visual breakdown of measured code properties
              and analysis findings
            </CardDescription>

          </div>

          <Badge variant="outline">
            {metrics.metricsSource ?? "Local estimate"}
          </Badge>

        </div>

      </CardHeader>

      <CardContent className="space-y-8">

        {/* COMPLEXITY OVERVIEW */}

        <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-background/50 border border-border/50">

          <div>

            <h4 className="font-semibold">

              {advanced
                ? "Maximum Control-flow Complexity"
                : "Estimated Complexity"}

            </h4>

            <p className="text-sm text-muted-foreground">
              {advanced
                ? "Syntax-based decision complexity"
                : "Approximate local calculation"}
            </p>

          </div>

          <div className="text-right">

            <span className={`text-4xl font-bold ${complexityLevel.color}`}>
              {metrics.complexity}
            </span>

            <p className={`text-sm ${complexityLevel.color}`}>
              {complexityLevel.label}
            </p>

          </div>

        </div>

        {/* METRICS CHARTS */}

        <div className="grid md:grid-cols-2 gap-6">

          <div className="space-y-4">

            <h4 className="font-semibold flex items-center gap-2">

              <TrendingUp className="w-5 h-5 text-primary" />

              Code Composition

            </h4>

            <div className="h-64">

              <ResponsiveContainer width="100%" height="100%">

                <BarChart
                  data={compositionData}
                  layout="vertical"
                >

                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="hsl(var(--border))"
                  />

                  <XAxis
                    type="number"
                    allowDecimals={false}
                    stroke="hsl(var(--muted-foreground))"
                  />

                  <YAxis
                    dataKey="name"
                    type="category"
                    width={85}
                    stroke="hsl(var(--muted-foreground))"
                  />

                  <Tooltip
                    contentStyle={tooltipStyle}
                  />

                  <Bar
                    dataKey="lines"
                    name="Physical lines"
                    radius={[0, 4, 4, 0]}
                  >

                    {compositionData.map((item) => (

                      <Cell
                        key={item.name}
                        fill={item.color}
                      />

                    ))}

                  </Bar>

                </BarChart>

              </ResponsiveContainer>

            </div>

          </div>

          <div className="space-y-4">

            <h4 className="font-semibold flex items-center gap-2">

              <Activity className="w-5 h-5 text-primary" />

              Complexity Breakdown

            </h4>

            {advanced &&
             metrics.averageComplexity !== undefined &&
             metrics.totalFunctionComplexity !== undefined ? (

              <>

                <div className="h-64">

                  <ResponsiveContainer width="100%" height="100%">

                    <BarChart data={complexityData}>

                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                      />

                      <XAxis
                        dataKey="name"
                        stroke="hsl(var(--muted-foreground))"
                      />

                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                      />

                      <Tooltip
                        contentStyle={tooltipStyle}
                      />

                      <Bar
                        dataKey="value"
                        name="Complexity"
                        radius={[4, 4, 0, 0]}
                      >

                        {complexityData.map((item) => (

                          <Cell
                            key={item.name}
                            fill={item.color}
                          />

                        ))}

                      </Bar>

                    </BarChart>

                  </ResponsiveContainer>

                </div>

                <p className="text-xs text-muted-foreground">
                  Maximum represents the highest measured
                  scope complexity. Average and total describe
                  measured functions or methods.
                </p>

              </>

            ) : (

              <div className="h-64 flex items-center justify-center rounded-lg border border-border/50 p-6">

                <p className="text-sm text-muted-foreground text-center">
                  Advanced complexity metrics are unavailable.
                </p>

              </div>

            )}

          </div>

        </div>

        {/* ISSUE DISTRIBUTION */}

        <div className="space-y-4">

          <h4 className="font-semibold flex items-center gap-2">

            <PieChartIcon className="w-5 h-5 text-primary" />

            Analysis Finding Distribution

          </h4>

          {totalIssues > 0 ? (

            <div className="flex items-center gap-6 flex-wrap">

              <div className="h-48 w-48">

                <ResponsiveContainer width="100%" height="100%">

                  <PieChart>

                    <Pie
                      data={issueData}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={70}
                      paddingAngle={3}
                      dataKey="value"
                      nameKey="name"
                    >

                      {issueData.map((item) => (

                        <Cell
                          key={item.name}
                          fill={item.color}
                        />

                      ))}

                    </Pie>

                    <Tooltip
                      contentStyle={tooltipStyle}
                    />

                  </PieChart>

                </ResponsiveContainer>

              </div>

              <div className="space-y-3">

                {issueData.map((item) => (

                  <div
                    key={item.name}
                    className="flex items-center gap-3"
                  >

                    <div
                      className="w-3 h-3 rounded-full"
                      style={{
                        backgroundColor: item.color,
                      }}
                    />

                    <span className="text-sm">
                      {item.name}: {item.value}
                    </span>

                  </div>

                ))}

              </div>

            </div>

          ) : (

            <div className="p-4 rounded-lg border border-border/50 text-sm text-muted-foreground">
              No findings were reported by the completed checks.
            </div>

          )}

        </div>

        {/* MEASUREMENT LIMITATIONS */}

        <div className="flex items-start gap-3 p-4 rounded-lg bg-background/50 border border-border/50">

          <Info className="w-5 h-5 text-primary flex-shrink-0" />

          <p className="text-sm text-muted-foreground">
            These charts display measured or estimated code
            properties. They do not measure test coverage,
            documentation quality, Halstead Volume or overall
            software correctness.
          </p>

        </div>

      </CardContent>

    </Card>
  );
};
