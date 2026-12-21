
import {
  analyzeCode,
  type AnalysisResult,
  type Issue,
} from "@/utils/codeAnalysis";

import { requestStaticAnalysis } from "./staticAnalysisApi";
import { requestMetrics } from "./metricsApi";


// --------------------------------------------------
// IDENTIFY EQUIVALENT SECURITY FINDINGS
// --------------------------------------------------

function getSecurityCategory(issue: Issue): string | null {
  const title = issue.title.toLowerCase();

  if (/\bb307\b|eval\(\)/i.test(title)) {
    return "unsafe-eval";
  }

  if (/\bb105\b|\bb106\b|\bb107\b|hardcoded credentials/i.test(title)) {
    return "hardcoded-secret";
  }

  if (/\bb303\b|\bb324\b|weak cryptographic/i.test(title)) {
    return "weak-crypto";
  }

  if (/\bb608\b|sql injection/i.test(title)) {
    return "sql-injection";
  }

  return null;
}


// --------------------------------------------------
// FILTER LOCAL PYTHON FINDINGS
// --------------------------------------------------

function filterPythonIssues(
  localIssues: Issue[],
  backendIssues: Issue[]
): Issue[] {

  return localIssues
    .filter((issue) => {
      const title = issue.title.toLowerCase();

      // Remove JavaScript-specific and unreliable checks
      if (
        title.includes("assignment operator in conditional") ||
        title.includes("missing backticks") ||
        title.includes("string used in numeric context") ||
        title.includes("missing semicolons") ||
        title.includes("innerhtml") ||
        title.includes("console statements") ||
        title.includes("missing error handling") ||
        title.includes("long function detected") ||
        title.startsWith("typo:")
      ) {
        return false;
      }

      // Prefer backend security findings
      const category = getSecurityCategory(issue);

      if (category) {
        const matchingIssue = backendIssues.some((finding) => {
          if (getSecurityCategory(finding) !== category) {
            return false;
          }

          return (
            issue.line === undefined ||
            issue.line === finding.line
          );
        });

        if (matchingIssue) {
          return false;
        }
      }

      return true;
    })

    // Correct Python-specific recommendations
    .map((issue): Issue => {
      const category = getSecurityCategory(issue);

      const updatedIssue: Issue = {
        ...issue,
        source: "Local Heuristic",
      };

      if (category === "unsafe-eval") {
        return {
          ...updatedIssue,
          type: "warning",
          title: "Potential unsafe eval() usage",
          description:
            "Possible use of eval(). Evaluating untrusted input can execute arbitrary Python code.",
          suggestion:
            "Avoid eval(). Use json.loads() for JSON, ast.literal_eval() for supported Python literals with trusted or bounded input, or explicit operations.",
        };
      }

      if (category === "hardcoded-secret") {
        return {
          ...updatedIssue,
          type: "warning",
          title: "Potential hardcoded credentials",
          description:
            "A string assigned to a credential-like variable was detected. Verify whether it contains a real secret.",
          suggestion:
            "Load credentials using os.environ or a secret manager. Rotate any exposed real credentials.",
        };
      }

      if (category === "weak-crypto") {
        return {
          ...updatedIssue,
          type: "warning",
          title: "Potential weak cryptographic usage",
          description:
            "A potentially weak cryptographic pattern was detected. Review its intended security purpose.",
          suggestion:
            "Use appropriate modern hashing algorithms. For password storage, use Argon2id, bcrypt or scrypt.",
        };
      }

      if (category === "sql-injection") {
        return {
          ...updatedIssue,
          type: "warning",
          title: "Potential SQL injection risk",
          description:
            "Possible SQL string construction detected. Check whether untrusted input is included in the query.",
          suggestion:
            "Use parameterized queries with the placeholder syntax supported by your database driver.",
        };
      }

      if (issue.title.toLowerCase().includes("magic numbers")) {
        updatedIssue.suggestion =
          "Replace unexplained numeric values with meaningful named constants, such as MAX_RETRIES = 3.";
      }

      return updatedIssue;
    });
}


// --------------------------------------------------
// REMOVE DUPLICATE FINDINGS
// --------------------------------------------------

function removeDuplicates(issues: Issue[]): Issue[] {
  const seen = new Set<string>();

  return issues.filter((issue) => {
    const key = JSON.stringify([
      issue.title.toLowerCase().trim(),
      issue.line ?? null,
      issue.description.toLowerCase().trim(),
    ]);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);

    return true;
  });
}


// --------------------------------------------------
// CALCULATE CODE QUALITY SCORE
// --------------------------------------------------


function calculateQualityScore(
  issues: Issue[],
  metrics: AnalysisResult["metrics"]
): number {

  const actualIssues = issues.filter(
    (issue) =>
      issue.source !== "System" &&
      issue.title !== "Static Analysis Incomplete"
  );

  const critical = actualIssues.filter(
    (issue) => issue.type === "critical"
  ).length;

  const warnings = actualIssues.filter(
    (issue) => issue.type === "warning"
  ).length;

  const info = actualIssues.filter(
    (issue) => issue.type === "info"
  ).length;

  let score = 100;

  // Severity-based deductions
  score -= Math.min(60, critical * 15);
  score -= Math.min(40, warnings * 8);
  score -= Math.min(15, info * 3);

  // Use syntax-based complexity only
  const hasAdvancedMetrics =
    metrics.metricsSource === "Python AST + tokenize" ||
    metrics.metricsSource === "Tree-sitter Java";

  if (hasAdvancedMetrics) {

    if (metrics.complexity > 20) {
      score -= 15;
    } else if (metrics.complexity > 15) {
      score -= 10;
    } else if (metrics.complexity > 10) {
      score -= 5;
    }

    // Long function or method penalty
    if ((metrics.longestFunction ?? 0) > 100) {
      score -= 10;
    } else if ((metrics.longestFunction ?? 0) > 60) {
      score -= 5;
    }
  }

  // Critical findings prevent a high quality rating
  if (critical > 0) {
    score = Math.min(score, 59);
  }

  return Math.round(
    Math.max(0, Math.min(100, score))
  );
}




// --------------------------------------------------
// MAIN ADVANCED ANALYSIS ENGINE
// --------------------------------------------------

export async function analyzeCodeAdvanced(
  code: string,
  language: string
): Promise<AnalysisResult> {

  const normalizedLanguage = language.toLowerCase().trim();

  // Generate existing local metrics and analysis
  const localResult = analyzeCode(
    code,
    normalizedLanguage
  );

  // Preserve existing support for other languages
  if (
    !code.trim() ||
    !["python", "java"].includes(normalizedLanguage)
  ) {
    return localResult;
  }

  let issues: Issue[] = [];



let metrics: AnalysisResult["metrics"] = {
  ...localResult.metrics,
  metricsSource: "Local estimate"
};

  try {

    // Request advanced backend analysis
    const staticResult = await requestStaticAnalysis(
      code,
      normalizedLanguage
    );

    const backendIssues = staticResult.issues;


    // ----------------------------------------------
    // PYTHON STATIC ANALYSIS
    // AST + RUFF + BANDIT
    // ----------------------------------------------

    if (normalizedLanguage === "python") {

      const hasSyntaxError = backendIssues.some(
        (issue) => issue.title === "Python Syntax Error"
      );

      if (hasSyntaxError) {

        issues = [
          ...backendIssues,
          {
            type: "info",
            title: "Static Analysis Incomplete",
            description:
              "Further static and security analysis requires valid Python syntax.",
            suggestion:
              "Correct the syntax error and analyze the code again.",
            source: "System",
          },
        ];

      } else {

        const filteredLocalIssues = filterPythonIssues(
          localResult.issues,
          backendIssues
        );

        issues = [
          ...backendIssues,
          ...filteredLocalIssues,
        ];
      }
    }


    // ----------------------------------------------
    // JAVA STATIC ANALYSIS
    // JAVAC COMPILER
    // ----------------------------------------------

    else if (normalizedLanguage === "java") {

      // Use verified Java compiler diagnostics
      issues = [...backendIssues];

      const hasCompilationError = backendIssues.some(
        (issue) =>
          issue.source === "javac" &&
          issue.type === "critical"
      );

      if (hasCompilationError) {

        issues.push({
          type: "info",
          title: "Java Compilation Failed",
          description:
            "The Java compiler detected errors in the submitted source code.",
          suggestion:
            "Resolve the compilation errors before running the program.",
          source: "System",
        });
      }
    }

  } catch (error) {

    console.error("Advanced analysis failed:", error);

    // Preserve limited Python heuristic analysis
    if (normalizedLanguage === "python") {

      issues = filterPythonIssues(
        localResult.issues,
        []
      );

    } else {

      // Avoid unreliable Java heuristic findings
      issues = [];
    }

    issues.push({
      type: "info",
      title: "Advanced Analysis Unavailable",
      description:
        "The backend analysis could not be completed. Results may be incomplete.",
      suggestion:
        "Check the Flask backend and Docker Desktop, then analyze the code again.",
      source: "System",
    });
  }


  // ----------------------------------------------
  // REMOVE DUPLICATES
  // ----------------------------------------------

// Request syntax-based code metrics
try {
  metrics = await requestMetrics(
    code,
    normalizedLanguage
  );
} catch (error) {
  console.error("Metrics analysis failed:", error);

  issues.push({
    type: "info",
    title: "Advanced Metrics Unavailable",
    description:
      "Syntax-based metrics could not be calculated. Displayed metrics are local estimates.",
    suggestion:
      "Check source code syntax and backend availability.",
    source: "System"
  });
}

  issues = removeDuplicates(issues);


  // ----------------------------------------------
  // SORT ISSUES BY SEVERITY AND LINE NUMBER
  // ----------------------------------------------

  const priority = {
    critical: 0,
    warning: 1,
    info: 2,
  };

  issues.sort((a, b) => {
    return (
      priority[a.type] - priority[b.type] ||
      (a.line ?? Infinity) - (b.line ?? Infinity)
    );
  });


  // ----------------------------------------------
  // CALCULATE FINAL QUALITY SCORE
  // ----------------------------------------------

  const score = calculateQualityScore(
    issues,
    metrics
  );


  // ----------------------------------------------
  // RETURN FINAL ANALYSIS RESULT
  // ----------------------------------------------

  return {
    ...localResult,
    issues,
    metrics,
    score,
  };
}
