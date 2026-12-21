import { useAuth } from "@/contexts/AuthContext";
import { LoginRequired } from "@/components/LoginRequired";

import { lazy, Suspense } from "react";
import { ComponentLoader } from "@/components/ComponentLoader";


import { useState, useRef, useCallback } from "react";
import { Navigation } from "@/components/Navigation";
import { Hero } from "@/components/Hero";
import { SupportedLanguages } from "@/components/SupportedLanguages";
import { CodeInput } from "@/components/CodeInput";
import { OutputConsole } from "@/components/OutputConsole";

import { Footer } from "@/components/Footer";
import { PrivacyBanner } from "@/components/PrivacyBanner";
import type { AnalysisResult } from "@/utils/codeAnalysis";
import { analyzeCodeAdvanced } from "@/services/advancedAnalysis";

// Demo code examples
const DEMO_EXAMPLES = {
  python: {
    code: `def factorial(n):
    if n < 0:
        return "Not defined for negative numbers"
    elif n = 0 or n == 1:  # Bug: assignment instead of comparison
        return 1
    else:
        return n * factorial(n - 1)

number = "5"  # Bug: string instead of integer
result = factorial(number)
print(f"Factorial of {number} is: {result}")

# TODO: Add input validation
API_KEY = "sk_live_1234567890abcdef"  # Security: hardcoded secret

def process_data(data):
    eval(data)  # Security: dangerous eval usage

password = "admin123"  # Security: hardcoded password`,
    language: "python",
  },

  java: {
    code: `public class Calculator {
    public static int factorial(int n) {
        if (n < 0) {
            return -1; // Bug: should throw exception
        } else if (n = 0 || n == 1) { // Bug: assignment instead of comparison
            return 1;
        } else {
            return n * factorial(n - 1);
        }
    }

    public static void main(String[] args) {
        String number = "5";
        int result = factorial(Integer.parseInt(number));
        System.out.println("Factorial of " + number + " is: " + result);

        // TODO: Add input validation
        String API_KEY = "sk_live_1234567890abcdef";
        String password = "admin123";

        // Security: SQL injection vulnerability
        String query = "SELECT * FROM users WHERE id = " + args[0];
    }
}`,
    language: "java",
  },
};

const AnalysisResults = lazy(() =>
  import("@/components/AnalysisResults").then(module => ({
    default: module.AnalysisResults
  }))
);

const IndexContent = () => {
  const { user, session, isLoading } = useAuth();
  const canAccess = !isLoading && !!user && !!session;
  // Application state
  const [showResults, setShowResults] = useState(false);

  const [analysisResult, setAnalysisResult] =
    useState<AnalysisResult | null>(null);

  const [demoCode, setDemoCode] = useState<string>("");
  const [demoLanguage, setDemoLanguage] = useState<string>("");

  const [currentCode, setCurrentCode] = useState<string>("");

  const [currentLanguage, setCurrentLanguage] =
    useState<string>("javascript");

  const [demoIndex, setDemoIndex] = useState(0);

  const codeInputRef = useRef<HTMLDivElement>(null);
const handleCodeChange = useCallback(
  (code: string, language: string) => {
    setCurrentCode(code);
    setCurrentLanguage(language);
    setShowResults(false);
    setAnalysisResult(null);
  },
  []
);
  

  // Scroll to code editor
  const handleGetStarted = () => {
    codeInputRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  };

  // Load demonstration code
  const handleViewDemo = () => {
    const demoKeys = Object.keys(
      DEMO_EXAMPLES
    ) as (keyof typeof DEMO_EXAMPLES)[];

    const currentDemo =
      DEMO_EXAMPLES[demoKeys[demoIndex]];

    setDemoCode(currentDemo.code);
    setDemoLanguage(currentDemo.language);

    setCurrentCode(currentDemo.code);
    setCurrentLanguage(currentDemo.language);

    setShowResults(false);
    setAnalysisResult(null);

    // Cycle through demo examples
    setDemoIndex(
      (prev) => (prev + 1) % demoKeys.length
    );

    setTimeout(() => {
      codeInputRef.current?.scrollIntoView({
        behavior: "smooth",
      });
    }, 100);
  };

  // Advanced code analysis
  const handleAnalyze = async (
    code: string,
    language: string
  ): Promise<void> => {
    if (!canAccess) {
      throw new Error("Please sign in to continue.");
    }
    setCurrentCode(code);
    setCurrentLanguage(language);

    setShowResults(false);
    setAnalysisResult(null);

    // Local analysis + Python AST + Ruff
    const result = await analyzeCodeAdvanced(
      code,
      language
    );

    setAnalysisResult(result);
    setShowResults(true);

    // Scroll to analysis results
    setTimeout(() => {
      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: "smooth",
      });
    }, 100);
  };

  // Homepage layout
  return (
    <div className="min-h-screen bg-background">

      <Navigation />

      <Hero
        onGetStarted={handleGetStarted}
        onViewDemo={handleViewDemo}
      />

      <SupportedLanguages />

      {/* Code Editor */}
      <div ref={codeInputRef}>
        {isLoading ? (
          <ComponentLoader message="Checking your session..." />
        ) : canAccess ? (
          <CodeInput
            onAnalyze={handleAnalyze}
            onCodeChange={handleCodeChange}
            demoCode={demoCode}
            demoLanguage={demoLanguage}
          />
        ) : (
          <LoginRequired />
        )}
      </div>

      {/* Docker Output Console */}
      {canAccess && currentCode.trim() && (
        <div className="container mx-auto px-4 py-6">
          <OutputConsole
            key={JSON.stringify([
              currentLanguage,
              currentCode,
            ])}
            code={currentCode}
            language={currentLanguage}
          />
        </div>
      )}

      {/* Advanced Analysis Results */}
      {canAccess && showResults && analysisResult && (
        <Suspense fallback={<ComponentLoader message="Loading analysis results..." />}>
  <AnalysisResults
          result={analysisResult}
          code={currentCode}
          language={currentLanguage}
        />
</Suspense>
      )}

      <Footer />

      <PrivacyBanner />

    </div>
  );
};

const Index = () => {
  const { user } = useAuth();

  return (
    <IndexContent key={user?.id ?? "guest"} />
  );
};

export default Index;
