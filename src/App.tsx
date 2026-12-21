
import { lazy, Suspense } from "react";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

import {
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  BrowserRouter,
  Routes,
  Route,
} from "react-router-dom";

import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Loader2 } from "lucide-react";

// Route-based lazy loading
const Index = lazy(() => import("./pages/Index"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Security = lazy(() => import("./pages/Security"));
const Auth = lazy(() => import("./pages/Auth"));
const Upgrade = lazy(() => import("./pages/Upgrade"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

// Loading screen
function PageLoader() {
  return (
    <div
      className="min-h-screen flex items-center justify-center bg-background"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-4">

        <Loader2
          className="h-10 w-10 animate-spin text-primary"
          aria-hidden="true"
        />

        <h2 className="text-lg font-semibold text-foreground">
          AI Code Review
        </h2>

        <p className="text-sm text-muted-foreground">
          Loading your workspace...
        </p>

      </div>
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>

    <TooltipProvider>

      <Toaster />
      <Sonner />

      <BrowserRouter basename={import.meta.env.BASE_URL}>

        <AuthProvider>

          <Suspense fallback={<PageLoader />}>

            <Routes>

              <Route path="/" element={<Index />} />

              <Route path="/auth" element={<Auth />} />

              <Route path="/privacy" element={<Privacy />} />

              <Route path="/security" element={<Security />} />

              <Route path="/upgrade" element={<Upgrade />} />

              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFound />} />

            </Routes>

          </Suspense>

        </AuthProvider>

      </BrowserRouter>

    </TooltipProvider>

  </QueryClientProvider>
);

export default App;
