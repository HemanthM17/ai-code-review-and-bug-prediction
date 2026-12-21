from java_class_detector import detect_java_class

import json
import subprocess
import uuid
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
RULES_DIR = BASE_DIR / "security_rules"

SEMGREP_IMAGE = "ai-semgrep:1.189.0"
ANALYSIS_TIMEOUT = 30
MAX_CODE_SIZE = 50000

SECURITY_SUGGESTIONS = {
    "java-hardcoded-password":
        "Store credentials in environment variables or a secret manager.",

    "java-weak-md5":
        "Use an appropriate modern hashing algorithm for security.",

    "java-weak-sha1":
        "Use SHA-256 or another suitable modern algorithm.",

    "java-sql-injection-pattern":
        "Use PreparedStatement with parameterized queries.",

    "java-command-execution-pattern":
        "Avoid passing untrusted input to operating system commands.",

    "java-unsafe-deserialization":
        "Avoid deserializing untrusted objects and restrict accepted types.",

    "java-insecure-ecb":
        "Consider authenticated encryption such as AES-GCM.",

    "java-insecure-random":
        "Use SecureRandom for security-sensitive values."
}


def incomplete_analysis(message):
    return {
        "type": "info",
        "title": "Static Analysis Incomplete",
        "description": message,
        "suggestion": "Check Semgrep and Docker configuration.",
        "source": "Semgrep"
    }


def analyze_java_security(code):

    if not isinstance(code, str) or not code.strip():
        raise ValueError("Java source code cannot be empty.")

    if len(code.encode("utf-8")) > MAX_CODE_SIZE:
        raise ValueError("Java source code is too large.")

    if not (RULES_DIR / "java_security.yml").is_file():
        return [
            incomplete_analysis("Java security rules file is missing.")
        ]

    container_name = f"security-analyzer-{uuid.uuid4().hex}"

    filename = detect_java_class(code)["filename"]

    issues = []

    command = [
        "docker", "run",
        "--rm", "-i",
        "--pull", "never",
        "--name", container_name,
        "--network", "none",
        "--memory", "768m",
        "--memory-swap", "768m",
        "--cpus", "1",
        "--pids-limit", "128",
        "--cap-drop", "ALL",
        "--security-opt", "no-new-privileges",
        "--read-only",
        "--user", "65534:65534",
        "--tmpfs", "/tmp:rw,nosuid,nodev,size=64m,mode=1777",
        "--tmpfs", "/src:rw,nosuid,nodev,size=64m,uid=65534,gid=65534,mode=0700",
        "-e", "HOME=/tmp",
        "-e", "SEMGREP_SEND_METRICS=off",
        "-v", f"{RULES_DIR}:/rules:ro",
        "-w", "/src",
        "--entrypoint", "/bin/sh",
        SEMGREP_IMAGE,
        "-c",
        'cat > "/src/$1" && '
        'exec semgrep scan '
        '--config /rules/java_security.yml '
        '--metrics=off '
        '--disable-version-check '
        '--no-git-ignore '
        '--disable-nosem '
        '--strict '
        '--jobs 1 '
        '--json "/src/$1"',
        "security-runner",
        filename,
    ]

    try:

        result = subprocess.run(
            command,
            input=code,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=ANALYSIS_TIMEOUT
        )

        
        if result.returncode != 0:

            return [
                incomplete_analysis(
                    "Semgrep could not complete the security scan."
                )
            ]


        try:
            report = json.loads(result.stdout)

        except json.JSONDecodeError:
            return [
                incomplete_analysis(
                    "Semgrep returned an invalid JSON report."
                )
            ]

        for finding in report.get("results", []):

            rule = finding.get(
                "check_id", "unknown-rule"
            ).split(".")[-1]

            extra = finding.get("extra", {})
            start = finding.get("start", {})

            severity = extra.get("severity", "WARNING")

            severity_map = {
                "ERROR": "critical",
                "WARNING": "warning",
                "INFO": "info"
            }

            issues.append({
                "type": severity_map.get(severity, "warning"),

                "title": f"Semgrep: {rule}",

                "description": extra.get(
                    "message",
                    "Potential security issue detected."
                ),

                "line": start.get("line", 1),

                "suggestion": SECURITY_SUGGESTIONS.get(
                    rule,
                    "Review this potential security issue."
                ),

                "source": "Semgrep"
            })

        scanned = report.get("paths", {}).get("scanned", [])

        if report.get("errors") or f"/src/{filename}" not in scanned:
            issues.append(
                incomplete_analysis(
                    "Semgrep reported errors or did not scan the source file."
                )
            )

        return issues

    except subprocess.TimeoutExpired:
        return [
            incomplete_analysis(
                "Security analysis exceeded the time limit."
            )
        ]

    except OSError:
        return [
            incomplete_analysis(
                "Docker could not be started."
            )
        ]

    finally:

        try:
            subprocess.run(
                ["docker", "rm", "-f", container_name],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=10
            )

        except (OSError, subprocess.TimeoutExpired):
            pass
