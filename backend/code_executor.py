from java_class_detector import detect_java_class

import subprocess
import threading
import time
import uuid

MAX_CODE_SIZE = 50000
MAX_INPUT_SIZE = 10000
MAX_OUTPUT_SIZE = 64000
EXECUTION_TIMEOUT = 20

IMAGES = {
    "python": "python:3.12-slim",
    "java": "eclipse-temurin:21-jdk",
}


def execute_code(code, language, stdin=""):
    language = language.lower().strip()

    if language not in IMAGES:
        raise ValueError("Only Python and Java are supported.")

    if not code.strip():
        raise ValueError("Source code cannot be empty.")

    if len(code.encode("utf-8")) > MAX_CODE_SIZE:
        raise ValueError("Source code is too large.")

    if len(stdin.encode("utf-8")) > MAX_INPUT_SIZE:
        raise ValueError("Program input is too large.")

    container_name = f"code-runner-{uuid.uuid4().hex}"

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
        IMAGES[language],
    ]

    if language == "python":
        command.extend([
            "python", "-B", "-u", "-c", code
        ])
    else:
        java_info = detect_java_class(code)

        command.extend([
            "sh", "-c",
            'printf "%s" "$1" > "/tmp/$2" && '
            'javac -J-Xmx256m -proc:none '
            '-encoding UTF-8 -d /tmp "/tmp/$2" && '
            'java -Xmx128m -cp /tmp "$3"',
            "runner",
            code,
            java_info["filename"],
            java_info["main_class"],
        ])

    started = time.monotonic()
    output = bytearray()
    output_limit = threading.Event()
    process = None

    def read_output():
        while True:
            chunk = process.stdout.read1(4096)

            if not chunk:
                break

            remaining = MAX_OUTPUT_SIZE - len(output)
            output.extend(chunk[:remaining])

            if len(chunk) > remaining:
                output_limit.set()
                break

    def write_input():
        try:
            process.stdin.write(stdin.encode("utf-8"))
            process.stdin.close()
        except (BrokenPipeError, OSError):
            pass

    def remove_container():
        try:
            subprocess.run(
                ["docker", "rm", "-f", container_name],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=10,
            )
        except (OSError, subprocess.TimeoutExpired):
            pass

    try:
        process = subprocess.Popen(
            command,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )

        reader = threading.Thread(
            target=read_output, daemon=True
        )
        writer = threading.Thread(
            target=write_input, daemon=True
        )

        reader.start()
        writer.start()

        status = "success"

        while process.poll() is None:
            if output_limit.is_set():
                status = "output_limit"
                break

            if time.monotonic() - started > EXECUTION_TIMEOUT:
                status = "timeout"
                break

            time.sleep(0.05)

        if status != "success":
            remove_container()

            if process.poll() is None:
                process.kill()

        process.wait(timeout=5)
        reader.join(timeout=2)

        if output_limit.is_set():
            status = "output_limit"

        if status == "success" and process.returncode != 0:
            status = "error"

        result = output.decode("utf-8", errors="replace")

        if status == "timeout":
            result += "\nExecution timed out."

        elif status == "output_limit":
            result += "\nOutput limit exceeded."

        return {
            "status": status,
            "language": language,
            "output": result,
            "exit_code": process.returncode,
            "execution_time": round(
                time.monotonic() - started, 3
            ),
        }

    except FileNotFoundError:
        raise RuntimeError(
            "Docker is not installed or available."
        )

    finally:
        if process is not None:
            if process.poll() is None:
                process.kill()

            remove_container()
