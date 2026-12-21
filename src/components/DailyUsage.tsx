import { useEffect, useState } from "react";
import {
  BrainCircuit,
  Wrench,
  Terminal,
  ShieldCheck,
  Scan,
  BarChart3,
  RefreshCw,
  Clock,
  AlertCircle,
  Crown
} from "lucide-react";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

import { useAuth } from "@/contexts/AuthContext";

import {
  getUsageSummary,
  type UsageSummary,
  type UsageFeature
} from "@/services/usageApi";

const features = [
  {
    key: "review",
    label: "AI Code Reviews",
    icon: BrainCircuit
  },
  {
    key: "fix",
    label: "AI Fix Generation",
    icon: Wrench
  },
  {
    key: "execute",
    label: "Code Execution",
    icon: Terminal
  },
  {
    key: "validate-fix",
    label: "Auto Fix & Validate",
    icon: ShieldCheck
  },
  {
    key: "static-analysis",
    label: "Static Analysis",
    icon: Scan
  },
  {
    key: "metrics",
    label: "Advanced Metrics",
    icon: BarChart3
  }
] as const;

export function DailyUsage() {
  const { user } = useAuth();

  return user ? (
    <DailyUsageContent key={user.id} />
  ) : null;
}

function DailyUsageContent() {

  const [usage, setUsage] =
    useState<UsageSummary | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {

    const controller = new AbortController();

    async function loadUsage() {

      setLoading(true);
      setError("");

      try {

        const result = await getUsageSummary(
          controller.signal
        );

        if (!controller.signal.aborted) {
          setUsage(result);
        }

      } catch (err) {

        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load daily usage."
          );
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadUsage();

    return () => controller.abort();

  }, [refreshKey]);

  useEffect(() => {

    const refresh = () => {
      setRefreshKey(previous => previous + 1);
    };

    const interval = window.setInterval(refresh, 30000);

    window.addEventListener("focus", refresh);
    window.addEventListener("api-usage-updated", refresh);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(
        "api-usage-updated",
        refresh
      );
    };

  }, []);

  return (
    <Card className="border-border/50 bg-card/50 mb-8">

      <CardHeader>

        <div className="flex flex-wrap items-center justify-between gap-3">

          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Daily API Usage
          </CardTitle>

          <div className="flex items-center gap-2">

            {usage && (
              <Badge variant="outline">
                {usage.plan === "pro" && (
                  <Crown className="h-3 w-3 mr-1" />
                )}
                {usage.plan === "pro"
                  ? "Pro Plan"
                  : "Free Plan"}
              </Badge>
            )}

            <Button
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() =>
                setRefreshKey(previous => previous + 1)
              }
            >
              <RefreshCw
                className={
                  "h-4 w-4 mr-2 " +
                  (loading ? "animate-spin" : "")
                }
              />
              Refresh
            </Button>

          </div>

        </div>

      </CardHeader>

      <CardContent className="space-y-5">

        {error && (
          <div className="flex items-center gap-2 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
            {usage && " Displayed usage may be outdated."}
          </div>
        )}

        {loading && !usage && (
          <p className="text-sm text-muted-foreground">
            Loading your daily usage...
          </p>
        )}

        {usage && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

              {features.map(feature => {

                const item =
                  usage.features[
                    feature.key as UsageFeature
                  ];

                const exhausted = item.remaining === 0;

                const percentage = Math.min(
                  100,
                  (item.used / item.limit) * 100
                );

                return (
                  <div
                    key={feature.key}
                    className="rounded-lg border border-border bg-muted/20 p-4 space-y-3"
                  >

                    <div className="flex items-center gap-2">

                      <feature.icon className="h-5 w-5 text-primary" />

                      <span className="text-sm font-medium">
                        {feature.label}
                      </span>

                    </div>

                    <div className="text-2xl font-bold">

                      <span className={
                        exhausted ? "text-destructive" : ""
                      }>
                        {item.used}
                      </span>

                      <span className="text-sm text-muted-foreground font-normal">
                        {" / "}{item.limit}
                      </span>

                    </div>

                    <Progress value={percentage} />

                    <p className={
                      "text-xs " +
                      (exhausted
                        ? "text-destructive"
                        : "text-muted-foreground")
                    }>
                      {exhausted
                        ? "Daily limit reached"
                        : `${item.remaining} remaining`}
                    </p>

                  </div>
                );
              })}

            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">

              <Clock className="h-4 w-4" />

              Daily reset: 00:00 UTC (5:30 AM IST).
              Usage includes admitted requests.

            </div>
          </>
        )}

      </CardContent>

    </Card>
  );
}