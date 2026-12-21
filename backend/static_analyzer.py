
import ast
import json
import subprocess
import sys


# Security recommendations for Bandit findings
SECURITY_FIXES = {
    "B101": "Use explicit validation instead of assert for security checks.",
    "B102": "Avoid exec() with untrusted input.",
    "B105": "Store passwords in environment variables or a secret manager.",
    "B106": "Do not pass hardcoded passwords as function arguments.",
    "B107": "Remove hardcoded passwords from default arguments.",
    "B301": "Avoid deserializing untrusted pickle data.",
    "B303": "Use a modern cryptographic algorithm appropriate for the task.",
    "B324": "Avoid weak hashes for security-sensitive operations.",
    "B307": "Avoid eval(). Use safe parsing or explicit operations.",
    "B311": "Use the secrets module for security-sensitive random values.",
    "B506": "Use yaml.safe_load() for untrusted YAML data.",
    "B602": "Avoid shell=True and pass arguments as a list.",
    "B608": "Use parameterized SQL queries instead of string concatenation.",
    "B501": "Enable TLS certificate verification.",
    "B113": "Configure a timeout for HTTP requests.",
}


# Bandit security scanner
def analyze_security(code):
    issues = []

    try:
        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "bandit",
                "-f",
                "json",
                "-q",
                "--ignore-nosec",
                "-"
            ],
            input=code,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=15
        )

        if result.returncode not in (0, 1):
            raise RuntimeError("Bandit analysis failed.")

        report = json.loads(result.stdout)

        if report.get("errors"):
            raise RuntimeError("Bandit reported scan errors.")

        for finding in report.get("results", []):
            rule = finding.get("test_id", "")
            severity = finding.get("issue_severity", "LOW")
            confidence = finding.get("issue_confidence", "LOW")

            if severity == "HIGH":
                issue_type = "critical"
            elif severity == "MEDIUM":
                issue_type = "warning"
            else:
                issue_type = "info"

            issues.append({
                "type": issue_type,
                "title": (
                    f"Security: {rule} - "
                    f"{finding.get('test_name', 'Security issue')}"
                ),
                "description": (
                    f"{finding.get('issue_text', '')} "
                    f"Severity: {severity}. "
                    f"Confidence: {confidence}."
                ),
                "line": finding.get("line_number", 1),
                "suggestion": SECURITY_FIXES.get(
                    rule,
                    "Review this potential security vulnerability."
                ),
                "source": "Bandit"
            })

    except Exception:
        issues.append({
            "type": "info",
            "title": "Static Analysis Incomplete",
            "description": "Bandit security scanning could not be completed.",
            "suggestion": "Check Bandit installation and backend logs.",
            "source": "Bandit"
        })

    return issues


# Advanced Python static analysis
def analyze_python(code):
    issues = []

    # 1. Python syntax checking
    try:
        tree = ast.parse(code)

    except SyntaxError as error:
        return [{
            "type": "critical",
            "title": "Python Syntax Error",
            "description": error.msg,
            "line": error.lineno or 1,
            "suggestion": "Correct the Python syntax.",
            "source": "Python AST"
        }]

    # 2. Division by zero detection
    for node in ast.walk(tree):
        if isinstance(node, ast.BinOp):
            if isinstance(node.op, (ast.Div, ast.FloorDiv, ast.Mod)):
                if (
                    isinstance(node.right, ast.Constant)
                    and isinstance(node.right.value, (int, float))
                    and node.right.value == 0
                ):
                    issues.append({
                        "type": "critical",
                        "title": "Division by Zero",
                        "description": (
                            "This operation will raise "
                            "ZeroDivisionError if reached."
                        ),
                        "line": node.lineno,
                        "suggestion": (
                            "Validate the divisor or handle "
                            "ZeroDivisionError."
                        ),
                        "source": "Python AST"
                    })

    # 3. Ruff static analysis
    try:
        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "ruff",
                "check",
                "--isolated",
                "--no-cache",
                "--output-format",
                "json",
                "--select",
                "E9,F,B",
                "--stdin-filename",
                "submission.py",
                "-"
            ],
            input=code,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=10
        )

        if result.returncode not in (0, 1):
            raise RuntimeError("Ruff analysis failed.")

        findings = json.loads(result.stdout)

        for finding in findings:
            rule = finding.get("code") or ""
            location = finding.get("location") or {}
            fix = finding.get("fix") or {}

            severity = (
                "critical"
                if rule in ("F821", "F823")
                or rule.startswith("E9")
                else "warning"
            )

            issues.append({
                "type": severity,
                "title": f"Ruff: {rule}",
                "description": finding.get("message", ""),
                "line": location.get("row", 1),
                "suggestion": fix.get("message") or
                    "Review and correct the reported issue.",
                "source": "Ruff"
            })

    except Exception:
        issues.append({
            "type": "info",
            "title": "Static Analysis Incomplete",
            "description": "Ruff could not complete its analysis.",
            "suggestion": "Check Ruff installation.",
            "source": "Ruff"
        })

    # 4. Bandit security analysis
    issues.extend(analyze_security(code))

    return issues
