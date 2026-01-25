import { useState, useRef } from "react";
import { Navigation } from "@/components/Navigation";
import { Hero } from "@/components/Hero";
import { SupportedLanguages } from "@/components/SupportedLanguages";
import { CodeInput } from "@/components/CodeInput";
import { AnalysisResults } from "@/components/AnalysisResults";
import { Footer } from "@/components/Footer";
import { PrivacyBanner } from "@/components/PrivacyBanner";
// import { CodeHelpChat } from "@/components/CodeHelpChat";
import { analyzeCode, type AnalysisResult } from "@/utils/codeAnalysis";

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
    language: 'python'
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
        String number = "5"; // Bug: wrong type
        int result = factorial(Integer.parseInt(number));
        System.out.println("Factorial of " + number + " is: " + result);
        
        // TODO: Add input validation
        String API_KEY = "sk_live_1234567890abcdef"; // Security: hardcoded secret
        String password = "admin123"; // Security: hardcoded password
        
        // Security: SQL injection vulnerability
        String query = "SELECT * FROM users WHERE id = " + args[0];
    }
}`,
    language: 'java'
  }
};

const Index = () => {
  const [showResults, setShowResults] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [demoCode, setDemoCode] = useState<string>('');
  const [demoLanguage, setDemoLanguage] = useState<string>('');
  const [currentCode, setCurrentCode] = useState<string>('');
  const [currentLanguage, setCurrentLanguage] = useState<string>('javascript');
  const [demoIndex, setDemoIndex] = useState(0);
  const codeInputRef = useRef<HTMLDivElement>(null);

  const handleCodeChange = (code: string, language: string) => {
    setCurrentCode(code);
    setCurrentLanguage(language);
  };

  const handleGetStarted = () => {
    codeInputRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleViewDemo = () => {
    const demoKeys = Object.keys(DEMO_EXAMPLES) as (keyof typeof DEMO_EXAMPLES)[];
    const currentDemo = DEMO_EXAMPLES[demoKeys[demoIndex]];
    
    setDemoCode(currentDemo.code);
    setDemoLanguage(currentDemo.language);
    
    // Cycle to next demo for next click
    setDemoIndex((prev) => (prev + 1) % demoKeys.length);
    
    // Scroll to code input section
    setTimeout(() => {
      codeInputRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleAnalyze = (code: string, language: string) => {
    // Perform actual code analysis
    const result = analyzeCode(code, language);
    setAnalysisResult(result);
    setShowResults(true);
    
    // Scroll to results
    setTimeout(() => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }, 100);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <Hero onGetStarted={handleGetStarted} onViewDemo={handleViewDemo} />
      <SupportedLanguages />
      <div ref={codeInputRef}>
        <CodeInput 
          onAnalyze={handleAnalyze} 
          onCodeChange={handleCodeChange}
          demoCode={demoCode} 
          demoLanguage={demoLanguage} 
        />
      </div>
      {showResults && analysisResult && (
        <AnalysisResults 
          result={analysisResult} 
          code={currentCode} 
          language={currentLanguage} 
        />
      )}
      <Footer />
      <PrivacyBanner />
      {/* <CodeHelpChat 
        code={currentCode} 
        language={currentLanguage} 
        analysisResult={analysisResult} 
      /> */}
    </div>
  );
};

export default Index;
