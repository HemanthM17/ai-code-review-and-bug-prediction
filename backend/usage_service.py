import sqlite3

from flask import Blueprint, jsonify, g

from auth_service import require_auth
from rate_limiter import limiter
from usage_database import get_usage_summary


usage_api = Blueprint("usage_api", __name__)


@usage_api.route("/api/usage", methods=["GET"])
@require_auth
@limiter.limit("30 per minute")
def usage_summary():

    try:
        summary = get_usage_summary(g.user_id)

        return jsonify({
            "status": "success",
            **summary
        }), 200

    except sqlite3.Error:

        return jsonify({
            "status": "error",
            "error": "Usage service temporarily unavailable."
        }), 503