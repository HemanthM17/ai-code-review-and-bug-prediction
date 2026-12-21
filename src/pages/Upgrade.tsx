import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";

import {
  Check,
  Crown,
  Shield,
  ArrowLeft,
  Clock
} from "lucide-react";

import {
  getUsageSummary
} from "@/services/usageApi";

const plans = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    period: "/ forever",
    description: "For students and beginners",
    icon: Shield,
    features: [
      "5 AI code reviews per day",
      "3 AI fixes per day",
      "15 code executions per day",
      "2 auto validations per day",
      "10 static analyses per day",
      "20 advanced metrics per day",
      "Python and Java tools",
      "PDF and JSON report exports",
      "Private review history"
    ]
  },
  {
    id: "pro",
    name: "Pro",
    price: "$9",
    period: "/ month",
    description: "For active developers",
    icon: Crown,
    features: [
      "50 AI code reviews per day",
      "30 AI fixes per day",
      "100 code executions per day",
      "20 auto validations per day",
      "100 static analyses per day",
      "200 advanced metrics per day",
      "Python and Java tools",
      "PDF and JSON report exports",
      "Private review history"
    ]
  }
] as const;

export default function Upgrade() {

  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <UpgradeContent
      key={user?.id || "guest"}
      signedIn={Boolean(user)}
      navigate={navigate}
    />
  );
}

function UpgradeContent({
  signedIn,
  navigate
}: {
  signedIn: boolean;
  navigate: ReturnType<typeof useNavigate>;
}) {

  const [currentPlan, setCurrentPlan] =
    useState<"free" | "pro" | null>(null);

  const [loading, setLoading] =
    useState(signedIn);

  const [error, setError] = useState("");

  useEffect(() => {

    if (!signedIn) return;

    const controller = new AbortController();

    getUsageSummary(controller.signal)
      .then(data => {
        if (!controller.signal.aborted) {
          setCurrentPlan(data.plan);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Unable to verify your current plan.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [signedIn]);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">

      <div className="max-w-4xl mx-auto">

        <Button
          variant="ghost"
          onClick={() => navigate(signedIn ? "/dashboard" : "/")}
          className="mb-8"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>

        <div className="text-center mb-12">

          <Crown className="h-10 w-10 text-warning mx-auto mb-4" />

          <h1 className="text-3xl font-bold mb-3">
            Choose Your Plan
          </h1>

          <p className="text-muted-foreground">
            AI-powered code review, debugging and execution.
          </p>

          {loading && (
            <p className="text-sm mt-3">
              Checking your subscription...
            </p>
          )}

          {error && (
            <p className="text-sm text-destructive mt-3">
              {error}
            </p>
          )}

        </div>

        <div className="grid md:grid-cols-2 gap-6">

          {plans.map(plan => {

            const isCurrent = currentPlan === plan.id;

            return (
              <Card
                key={plan.id}
                className={
                  "border-border/50 bg-card/50 " +
                  (plan.id === "pro"
                    ? "border-primary/60"
                    : "")
                }
              >

                <CardHeader>

                  <plan.icon className="h-8 w-8 text-primary mb-3" />

                  <CardTitle className="flex items-center gap-2">

                    {plan.name}

                    {isCurrent && (
                      <Badge variant="secondary">
                        Current Plan
                      </Badge>
                    )}

                  </CardTitle>

                  <CardDescription>
                    {plan.description}
                  </CardDescription>

                  <div className="pt-3">

                    <span className="text-4xl font-bold">
                      {plan.price}
                    </span>

                    <span className="text-muted-foreground">
                      {" "}{plan.period}
                    </span>

                  </div>

                </CardHeader>

                <CardContent>

                  <ul className="space-y-4 mb-8">

                    {plan.features.map(feature => (
                      <li
                        key={feature}
                        className="flex items-center gap-3"
                      >
                        <Check className="h-4 w-4 text-success shrink-0" />

                        <span className="text-sm">
                          {feature}
                        </span>
                      </li>
                    ))}

                  </ul>

                  {isCurrent ? (

                    <Button
                      className="w-full"
                      variant="secondary"
                      disabled
                    >
                      Current Plan
                    </Button>

                  ) : plan.id === "pro" ? (

                    <Button className="w-full" disabled>
                      <Clock className="h-4 w-4 mr-2" />
                      Coming Soon
                    </Button>

                  ) : !signedIn ? (

                    <Button
                      className="w-full"
                      onClick={() => navigate("/auth")}
                    >
                      Get Started Free
                    </Button>

                  ) : (

                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={() => navigate("/dashboard")}
                    >
                      Back to Dashboard
                    </Button>

                  )}

                </CardContent>

              </Card>
            );
          })}

        </div>

        <div className="text-center text-sm text-muted-foreground mt-8 space-y-2">

          <p>
            Daily allowances reset at 00:00 UTC
            (5:30 AM IST).
          </p>

          <p>
            API rate limits apply to both plans.
          </p>

          <p>
            Pro pricing is provisional.
            Paid subscriptions are not yet available.
          </p>

        </div>

      </div>

    </div>
  );
}