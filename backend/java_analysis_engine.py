
from java_analyzer import analyze_java
from pmd_analyzer import analyze_pmd
from security_analyzer import analyze_java_security


def analyze_java_advanced(code):

    if not isinstance(code, str) or not code.strip():
        raise ValueError("Java source code cannot be empty.")

    # Stage 1: Java compiler analysis
    compiler_issues = analyze_java(code)

    has_compilation_error = any(
        issue["type"] == "critical"
        for issue in compiler_issues
    )

    compiler_incomplete = any(
        issue["title"] == "Static Analysis Incomplete"
        for issue in compiler_issues
    )

    if has_compilation_error or compiler_incomplete:
        return compiler_issues

    # Stage 2: PMD static analysis
    pmd_issues = analyze_pmd(code)

    # Stage 3: Semgrep security analysis
    security_issues = analyze_java_security(code)

    # Stage 4: Combine all findings
    all_issues = (
        compiler_issues
        + pmd_issues
        + security_issues
    )

    # Stage 5: Remove exact duplicate findings
    unique_issues = []
    seen = set()

    for issue in all_issues:

        key = (
            issue.get("title", "").strip().lower(),
            issue.get("line"),
            issue.get("description", "").strip().lower()
        )

        if key not in seen:
            seen.add(key)
            unique_issues.append(issue)

    # Stage 6: Sort findings by severity and line
    priority = {
        "critical": 0,
        "warning": 1,
        "info": 2
    }

    unique_issues.sort(
        key=lambda issue: (
            priority.get(issue.get("type"), 3),
            issue.get("line") or float("inf")
        )
    )

    return unique_issues

