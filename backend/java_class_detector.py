import re


def detect_java_class(code):
    # Remove comments, strings and character literals
    # before inspecting Java declarations.
    cleaned = re.sub(
        r'"""[\s\S]*?"""|'
        r'"(?:\\.|[^"\\])*"|'
        r"'(?:\\.|[^'\\])*'|"
        r'/\*[\s\S]*?\*/|//[^\r\n]*',
        lambda match: " " * len(match.group()),
        code
    )

    identifier = r"[A-Za-z_$][A-Za-z0-9_$]*"

    package_match = re.search(
        rf"\bpackage\s+({identifier}"
        rf"(?:\s*\.\s*{identifier})*)\s*;",
        cleaned
    )

    package_name = (
        re.sub(r"\s+", "", package_match.group(1))
        if package_match else ""
    )

    declaration_pattern = re.compile(
        rf"\b((?:(?:public|abstract|final|sealed|"
        rf"non-sealed|strictfp)\s+)*)"
        rf"(?:class|interface|enum|record)\s+"
        rf"({identifier})\b"
    )

    declarations = []

    for match in declaration_pattern.finditer(cleaned):
        prefix = cleaned[:match.start()]

        # Ignore nested class declarations.
        if prefix.count("{") != prefix.count("}"):
            continue

        declarations.append({
            "name": match.group(2),
            "public": "public" in match.group(1).split(),
            "start": match.start()
        })

    if not declarations:
        return {
            "class_name": "Main",
            "filename": "Main.java",
            "main_class": "Main"
        }

    public_class = next(
        (item for item in declarations if item["public"]),
        None
    )

    source_class = public_class or declarations[0]
    entry_class = source_class["name"]

    main_pattern = re.compile(
        r"\bstatic\s+(?:final\s+)?void\s+main\s*\("
    )

    for index, declaration in enumerate(declarations):
        end = (
            declarations[index + 1]["start"]
            if index + 1 < len(declarations)
            else len(cleaned)
        )

        class_body = cleaned[declaration["start"]:end]

        if main_pattern.search(class_body):
            entry_class = declaration["name"]
            break

    main_class = (
        f"{package_name}.{entry_class}"
        if package_name else entry_class
    )

    return {
        "class_name": source_class["name"],
        "filename": source_class["name"] + ".java",
        "main_class": main_class
    }