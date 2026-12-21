from java_class_detector import detect_java_class

import json
import subprocess
import uuid


PMD_IMAGE = "ai-java-pmd:7.10.0"
ANALYSIS_TIMEOUT = 30
MAX_CODE_SIZE = 50000


RULESETS = ",".join([
    # Best practices
    "category/java/bestpractices.xml/UnusedLocalVariable",
    "category/java/bestpractices.xml/UnusedPrivateMethod",
    "category/java/bestpractices.xml/UnusedPrivateField",
    "category/java/bestpractices.xml/UnusedFormalParameter",

    # Potential bugs
    "category/java/errorprone.xml/EmptyCatchBlock",
    "category/java/errorprone.xml/EmptyControlStatement",
    "category/java/errorprone.xml/CloseResource",
    "category/java/errorprone.xml/ReturnFromFinallyBlock",
    "category/java/errorprone.xml/AssignmentInOperand",

    # Code design
    "category/java/design.xml/AvoidCatchingGenericException",
    "category/java/design.xml/AvoidThrowingRawExceptionTypes",
    "category/java/design.xml/CyclomaticComplexity",
    "category/java/design.xml/CognitiveComplexity",

    # Security
    "category/java/security.xml/HardCodedCryptoKey",
    "category/java/security.xml/InsecureCryptoIv",
])


RULE_SUGGESTIONS = {
    "UnusedLocalVariable":
        "Remove the unused variable or use it meaningfully.",

    "UnusedPrivateMethod":
        "Remove the unused private method if it is unnecessary.",

    "UnusedPrivateField":
        "Remove the unused field or use it appropriately.",

    "EmptyCatchBlock":
        "Handle the exception appropriately instead of silently ignoring it.",

    "EmptyControlStatement":
        "Remove the empty statement or implement its intended behavior.",

    "AvoidCatchingGenericException":
        "Catch specific exception types whenever possible.",

    "AvoidThrowingRawExceptionTypes":
        "Use a specific exception type.",

    "UseTryWithResources":
        "Use try-with-resources to close resources automatically.",

    "CyclomaticComplexity":
        "Break complex logic into smaller methods.",

    "CognitiveComplexity":
        "Simplify nested conditions and extract smaller methods.",

    "AvoidUsingHardCodedIP":
        "Move environment-specific IP addresses into configuration.",

    "HardCodedCryptoKey":
        "Load cryptographic keys from a secure key management system.",

    "InsecureCryptoIv":
        "Use a secure initialization vector appropriate for the encryption algorithm.",

    "UseStringBufferForStringAppends":
        "Consider StringBuilder for repeated string concatenation."
}


def incomplete_analysis(message):
    return {
        "type": "info",
        "title": "Static Analysis Incomplete",
        "description": message,
        "suggestion": "Check PMD and Docker configuration.",
        "source": "PMD"
    }


def analyze_pmd(code):

    if not code.strip():
        raise ValueError("Java source code cannot be empty.")

    if len(code.encode("utf-8")) > MAX_CODE_SIZE:
        raise ValueError("Java source code is too large.")

    container_name = f"pmd-analyzer-{uuid.uuid4().hex}"

    filename = detect_java_class(code)["filename"]

    issues = []

    command = [
        "docker", "run",
        "--rm",
        "-i",
        "--pull", "never",
        "--name", container_name,
        "--network", "none",
        "--memory", "512m",
        "--memory-swap", "512m",
        "--cpus", "1",
        "--pids-limit", "128",
        "--cap-drop", "ALL",
        "--security-opt", "no-new-privileges",
        "--read-only",
        "--user", "65534:65534",
        "--tmpfs", "/tmp:rw,nosuid,nodev,size=64m",
        "--workdir", "/tmp",
        "-e", "JAVA_OPTS=-Xmx256m",
        "--entrypoint", "/bin/sh",
        PMD_IMAGE,
        "-c",
        'cat > "/tmp/$2" && '
        'exec /opt/pmd/bin/pmd check '
        '-d "/tmp/$2" '
        '-R "$1" '
        '-f json '
        '--no-cache '
        '--no-fail-on-violation '
        '--threads 1',
        "pmd-runner",
        RULESETS,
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
                    "PMD could not complete the Java scan."
                )
            ]

        try:
            report = json.loads(result.stdout)

        except json.JSONDecodeError:
            return [
                incomplete_analysis(
                    "PMD returned an invalid JSON report."
                )
            ]

        # Convert PMD findings to the existing issue format
        for file_report in report.get("files", []):

            for violation in file_report.get("violations", []):

                rule = violation.get("rule", "UnknownRule")

                priority = int(
                    violation.get("priority", 3)
                )

                ruleset = violation.get("ruleset", "")

                description = violation.get(
                    "description",
                    "Potential Java code issue."
                )

                if priority == 1:
                    severity = "critical"

                elif priority in (2, 3):
                    severity = "warning"

                else:
                    severity = "info"

                issues.append({
                    "type": severity,
                    "title": f"PMD: {rule}",
                    "description": (
                        f"{description} "
                        f"Category: {ruleset}. "
                        f"Priority: {priority}."
                    ),
                    "line": violation.get("beginline", 1),
                    "suggestion": RULE_SUGGESTIONS.get(
                        rule,
                        "Review and correct the reported Java issue."
                    ),
                    "source": "PMD"
                })

        # Report incomplete scans instead of silently ignoring errors
        if (
            report.get("processingErrors") or
            report.get("configurationErrors")
        ):
            issues.append(
                incomplete_analysis(
                    "PMD reported processing or configuration errors."
                )
            )

        return issues

    except subprocess.TimeoutExpired:

        return [
            incomplete_analysis(
                "PMD analysis exceeded the time limit."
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
