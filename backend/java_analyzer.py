from java_class_detector import detect_java_class

import re
import subprocess
import uuid


JAVA_IMAGE = "eclipse-temurin:21-jdk"
ANALYSIS_TIMEOUT = 20
MAX_CODE_SIZE = 50000


def analyze_java(code):
    if not code.strip():
        raise ValueError("Java source code cannot be empty.")

    if len(code.encode("utf-8")) > MAX_CODE_SIZE:
        raise ValueError("Java source code is too large.")

    issues = []

    container_name = f"java-analyzer-{uuid.uuid4().hex}"

    # Match the existing Java execution convention
    filename = detect_java_class(code)["filename"]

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
        JAVA_IMAGE,
        "sh", "-c",
        'cat > "/tmp/$1" && '
        'javac -J-Xmx256m -proc:none '
        '-Xlint:all -Xmaxerrs 50 -Xmaxwarns 50 '
        '-encoding UTF-8 -d /tmp "/tmp/$1"',
        "analyzer",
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

        output = result.stderr + "\n" + result.stdout

        # Extract Java compiler diagnostics
        pattern = re.compile(
            re.escape(filename) + r":(\d+):\s*"
            r"(error|warning):\s*([^\r\n]+)"
        )

        for match in pattern.finditer(output):
            line = int(match.group(1))
            severity = match.group(2)
            message = match.group(3).strip()

            suggestion = "Review the compiler diagnostic."

            if "cannot find symbol" in message:
                suggestion = (
                    "Check variable, class and method "
                    "declarations and spelling."
                )

            elif "incompatible types" in message:
                suggestion = (
                    "Use compatible data types or an "
                    "appropriate explicit conversion."
                )

            elif "';' expected" in message:
                suggestion = (
                    "Check whether a semicolon is missing."
                )

            elif "illegal start" in message:
                suggestion = (
                    "Check the Java syntax, brackets "
                    "and statement structure."
                )

            elif "should be declared in a file named" in message:
                suggestion = (
                    "Ensure the public type matches "
                    "the generated Java filename."
                )

            issues.append({
                "type": (
                    "critical"
                    if severity == "error"
                    else "warning"
                ),
                "title": (
                    "Java Compilation Error"
                    if severity == "error"
                    else "Java Compiler Warning"
                ),
                "description": message,
                "line": line,
                "suggestion": suggestion,
                "source": "javac"
            })

        if result.returncode != 0 and not issues:
            issues.append({
                "type": "info",
                "title": "Static Analysis Incomplete",
                "description": (
                    "Java compilation could not be completed."
                ),
                "suggestion": (
                    "Check Docker and the Java compiler logs."
                ),
                "source": "javac"
            })

        return issues

    except subprocess.TimeoutExpired:
        return [{
            "type": "info",
            "title": "Static Analysis Incomplete",
            "description": "Java compilation timed out.",
            "suggestion": "Try analyzing a smaller program.",
            "source": "javac"
        }]

    except OSError:
        return [{
            "type": "info",
            "title": "Static Analysis Incomplete",
            "description": "Docker could not be started.",
            "suggestion": "Ensure Docker Desktop is running.",
            "source": "javac"
        }]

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
