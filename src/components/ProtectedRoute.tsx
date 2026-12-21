import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

interface ProtectedRouteProps {
  children: ReactNode;
  requirePro?: boolean;
}

export function ProtectedRoute({
  children,
  requirePro = false
}: ProtectedRouteProps) {

  const {
    user,
    isLoading,
    isPro,
    isPlanLoading,
    subscriptionPlan
  } = useAuth();

  const location = useLocation();

  if (isLoading || (requirePro && isPlanLoading)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/auth"
        state={{ from: location }}
        replace
      />
    );
  }

  if (requirePro && subscriptionPlan === null) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">

        <p className="text-muted-foreground">
          Unable to verify your subscription.
        </p>

        <button
          className="text-primary underline"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>

      </div>
    );
  }

  if (requirePro && !isPro) {
    return (
      <Navigate
        to="/upgrade"
        state={{ from: location }}
        replace
      />
    );
  }

  return <>{children}</>;
}