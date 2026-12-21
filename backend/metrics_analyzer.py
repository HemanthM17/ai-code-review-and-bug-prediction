
import ast
import io
import tokenize

from tree_sitter import Language, Parser
import tree_sitter_java


JAVA_LANGUAGE = Language(tree_sitter_java.language())


# ==========================================
# COMMON LINE METRICS
# ==========================================

def calculate_line_metrics(code, comment_rows):

    lines = code.splitlines()

    blank_rows = {
        index
        for index, line in enumerate(lines, start=1)
        if not line.strip()
    }

    comment_rows = set(comment_rows) - blank_rows

    return {
        "linesOfCode": len(lines),
        "codeLines": len(lines) - len(blank_rows) - len(comment_rows),
        "commentLines": len(comment_rows),
        "blankLines": len(blank_rows)
    }


# ==========================================
# PYTHON METRICS
# ==========================================

def python_complexity(node):

    complexity = 1

    def visit(current):

        nonlocal complexity

        # Nested functions and classes are measured separately.
        if current is not node and isinstance(
            current,
            (ast.FunctionDef, ast.AsyncFunctionDef,
             ast.ClassDef, ast.Lambda)
        ):
            return

        if isinstance(
            current,
            (ast.If, ast.For, ast.AsyncFor,
             ast.While, ast.IfExp, ast.ExceptHandler)
        ):
            complexity += 1

        elif isinstance(current, ast.BoolOp):
            complexity += len(current.values) - 1

        elif isinstance(current, ast.comprehension):
            complexity += 1 + len(current.ifs)

        elif isinstance(current, ast.Match):
            for case in current.cases:
                is_default = (
                    isinstance(case.pattern, ast.MatchAs)
                    and case.pattern.pattern is None
                    and case.guard is None
                )

                if not is_default:
                    complexity += 1

                if case.guard is not None:
                    complexity += 1

        for child in ast.iter_child_nodes(current):
            visit(child)

    visit(node)

    return complexity


def analyze_python_metrics(code):

    tree = ast.parse(code)

    lines = code.splitlines()
    comment_rows = set()

    tokens = tokenize.generate_tokens(
        io.StringIO(code).readline
    )

    for token in tokens:

        if token.type == tokenize.COMMENT:

            row, column = token.start

            if not lines[row - 1][:column].strip():
                comment_rows.add(row)

    functions = [
        node for node in ast.walk(tree)
        if isinstance(
            node,
            (ast.FunctionDef, ast.AsyncFunctionDef)
        )
    ]

    classes = [
        node for node in ast.walk(tree)
        if isinstance(node, ast.ClassDef)
    ]

    complexities = [
        python_complexity(node)
        for node in functions
    ]

    function_lengths = [
        node.end_lineno - node.lineno + 1
        for node in functions
    ]

    module_complexity = python_complexity(tree)

    metrics = calculate_line_metrics(
        code,
        comment_rows
    )

    metrics.update({
        "functions": len(functions),
        "classes": len(classes),
        "complexity": max(
            [module_complexity] + complexities
        ),
        "totalFunctionComplexity": sum(complexities),
        "averageComplexity": round(
            sum(complexities) / len(complexities), 2
        ) if complexities else 0,
        "longestFunction": max(
            function_lengths, default=0
        ),
        "metricsSource": "Python AST + tokenize"
    })

    return metrics


# ==========================================
# JAVA SYNTAX TREE UTILITIES
# ==========================================

def walk_java(node):

    stack = [node]

    while stack:

        current = stack.pop()

        yield current

        stack.extend(reversed(current.children))


def java_complexity(node):

    complexity = 1

    decision_types = {
        "if_statement",
        "for_statement",
        "enhanced_for_statement",
        "while_statement",
        "do_statement",
        "catch_clause",
        "ternary_expression"
    }

    nested_scopes = {
        "method_declaration",
        "constructor_declaration",
        "compact_constructor_declaration",
        "lambda_expression",
        "class_declaration",
        "class_body"
    }

    stack = [node]

    while stack:

        current = stack.pop()

        if current != node and current.type in nested_scopes:
            continue

        if current.type in decision_types:
            complexity += 1

        elif current.type == "binary_expression":

            operator = current.child_by_field_name(
                "operator"
            )

            if operator and operator.type in ("&&", "||"):
                complexity += 1

        elif current.type == "switch_label":

            if any(
                child.type == "case"
                for child in current.children
            ):
                complexity += 1

        stack.extend(reversed(current.children))

    return complexity


# ==========================================
# JAVA METRICS
# ==========================================

def analyze_java_metrics(code):

    parser = Parser(JAVA_LANGUAGE)

    source = code.encode("utf-8")

    tree = parser.parse(source)

    if tree.root_node.has_error:
        raise ValueError("Java syntax contains parsing errors.")

    nodes = list(walk_java(tree.root_node))

    lines = code.splitlines()

    comment_rows = set()
    code_rows = set()

    for node in nodes:

        if node.type in (
            "line_comment",
            "block_comment"
        ):

            start = node.start_point.row + 1
            end = node.end_point.row + 1

            comment_rows.update(
                range(start, end + 1)
            )

        elif node.child_count == 0:

            start = node.start_point.row + 1
            end = node.end_point.row + 1

            code_rows.update(
                range(start, end + 1)
            )

    # Inline comments do not turn code lines
    # into comment-only lines.
    comment_rows -= code_rows

    functions = [
        node for node in nodes
        if node.type in (
            "method_declaration",
            "constructor_declaration",
            "compact_constructor_declaration"
        )
    ]

    classes = [
        node for node in nodes
        if node.type in (
            "class_declaration",
            "interface_declaration",
            "enum_declaration",
            "record_declaration",
            "annotation_type_declaration"
        )
    ]

    complexities = [
        java_complexity(node)
        for node in functions
        if node.child_by_field_name("body") is not None
    ]

    function_lengths = [
        node.end_point.row - node.start_point.row + 1
        for node in functions
    ]

    metrics = calculate_line_metrics(
        code,
        comment_rows
    )

    metrics.update({
        "functions": len(functions),
        "classes": len(classes),
        "complexity": max(complexities, default=0),
        "totalFunctionComplexity": sum(complexities),
        "averageComplexity": round(
            sum(complexities) / len(complexities), 2
        ) if complexities else 0,
        "longestFunction": max(
            function_lengths, default=0
        ),
        "metricsSource": "Tree-sitter Java"
    })

    return metrics


# ==========================================
# UNIFIED METRICS ENGINE
# ==========================================

def analyze_metrics(code, language):

    if not isinstance(code, str) or not code.strip():
        raise ValueError("Source code cannot be empty.")

    if len(code.encode("utf-8")) > 50000:
        raise ValueError("Source code is too large.")

    language = language.lower().strip()

    if language == "python":
        return analyze_python_metrics(code)

    if language == "java":
        return analyze_java_metrics(code)

    raise ValueError("Unsupported metrics language.")
