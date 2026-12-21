from rate_limiter import history_limit


import json
import sqlite3

from contextlib import closing
from datetime import datetime, timezone

from flask import Blueprint, request, jsonify, g

from auth_service import require_auth
from history_database import DB_PATH


history_api = Blueprint("history_api", __name__)


def get_connection():
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    return connection


@history_api.route("/api/history", methods=["POST"])
@require_auth
@history_limit
def save_history():

    if request.content_length and request.content_length > 100000:
        return jsonify({
            "status": "error",
            "error": "Report is too large."
        }), 413

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "error": "Invalid report."
        }), 400

    language = data.get("language")
    score = data.get("score")
    issues = data.get("issues", [])
    metrics = data.get("metrics", {})

    if not isinstance(language, str):
        return jsonify({"error": "Invalid language."}), 400

    language = language.strip().lower()

    if language not in ("python", "java"):
        return jsonify({
            "error": "Unsupported language."
        }), 400

    if type(score) is not int or not 0 <= score <= 100:
        return jsonify({
            "error": "Invalid quality score."
        }), 400

    if not isinstance(issues, list) or len(issues) > 1000:
        return jsonify({"error": "Invalid findings."}), 400

    if not isinstance(metrics, dict):
        return jsonify({"error": "Invalid metrics."}), 400

    counts = {
        "critical": 0,
        "warning": 0,
        "info": 0
    }

    for issue in issues:

        if not isinstance(issue, dict):
            return jsonify({"error": "Invalid finding."}), 400

        severity = issue.get("type")

        if not isinstance(severity, str) or severity not in counts:
            return jsonify({"error": "Invalid severity."}), 400

        counts[severity] += 1

    allowed_metrics = (
        "linesOfCode",
        "codeLines",
        "commentLines",
        "blankLines",
        "complexity",
        "functions",
        "classes",
        "totalFunctionComplexity",
        "averageComplexity",
        "longestFunction"
    )

    safe_metrics = {}

    for field in allowed_metrics:

        value = metrics.get(field)

        if type(value) in (int, float) and 0 <= value <= 1000000:
            safe_metrics[field] = value

    report = {
        "reportVersion": "1.0",
        "language": language,
        "score": score,
        "scoreType": "client_reported_heuristic",
        "metrics": safe_metrics,
        "issueCounts": counts,
        "reportType": "summary"
    }

    created_at = datetime.now(timezone.utc).isoformat()

    with closing(get_connection()) as connection:

        with connection:

            cursor = connection.execute("""
                INSERT INTO review_history (
                    user_id,
                    language,
                    quality_score,
                    critical_count,
                    warning_count,
                    info_count,
                    analysis_json,
                    created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                g.user_id,
                language,
                score,
                counts["critical"],
                counts["warning"],
                counts["info"],
                json.dumps(report, allow_nan=False),
                created_at
            ))

            record_id = cursor.lastrowid

    return jsonify({
        "status": "success",
        "id": record_id,
        "message": "Analysis saved successfully."
    }), 201


@history_api.route("/api/history", methods=["GET"])
@require_auth
@history_limit
def list_history():

    with closing(get_connection()) as connection:

        rows = connection.execute("""
            SELECT
                id,
                language,
                quality_score,
                critical_count,
                warning_count,
                info_count,
                created_at
            FROM review_history
            WHERE user_id = ?
            ORDER BY created_at DESC, id DESC
            LIMIT 100
        """, (g.user_id,)).fetchall()

    return jsonify({
        "status": "success",
        "history": [dict(row) for row in rows]
    }), 200


@history_api.route("/api/history/<int:record_id>", methods=["GET"])
@require_auth
@history_limit
def get_history_record(record_id):

    with closing(get_connection()) as connection:

        row = connection.execute("""
            SELECT id, analysis_json, created_at
            FROM review_history
            WHERE id = ? AND user_id = ?
        """, (record_id, g.user_id)).fetchone()

    if row is None:
        return jsonify({
            "status": "error",
            "error": "Report not found."
        }), 404

    return jsonify({
        "status": "success",
        "id": row["id"],
        "created_at": row["created_at"],
        "report": json.loads(row["analysis_json"])
    }), 200


@history_api.route("/api/history/<int:record_id>", methods=["DELETE"])
@require_auth
@history_limit
def delete_history(record_id):

    with closing(get_connection()) as connection:

        with connection:

            cursor = connection.execute("""
                DELETE FROM review_history
                WHERE id = ? AND user_id = ?
            """, (record_id, g.user_id))

            deleted = cursor.rowcount

    if deleted == 0:
        return jsonify({
            "status": "error",
            "error": "Report not found."
        }), 404

    return jsonify({
        "status": "success",
        "message": "Report deleted successfully."
    }), 200
