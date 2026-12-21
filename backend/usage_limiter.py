import sqlite3

from functools import wraps
from datetime import datetime, timedelta, timezone

from flask import g, jsonify

from usage_database import reserve_usage


def require_daily_quota(feature):

    def decorator(function):

        @wraps(function)
        def wrapper(*args, **kwargs):

            user_id = getattr(g, "user_id", None)

            if not user_id:
                return jsonify({
                    "status": "error",
                    "error": "Authentication required."
                }), 401

            try:
                usage = reserve_usage(user_id, feature)

            except sqlite3.Error:
                return jsonify({
                    "status": "error",
                    "error": "Usage service temporarily unavailable.",
                    "code": "USAGE_SERVICE_UNAVAILABLE"
                }), 503

            if not usage["allowed"]:

                now = datetime.now(timezone.utc)

                reset_at = (
                    now + timedelta(days=1)
                ).replace(
                    hour=0,
                    minute=0,
                    second=0,
                    microsecond=0
                )

                response = jsonify({
                    "status": "error",
                    "code": "DAILY_QUOTA_EXCEEDED",
                    "error": (
                        "Daily usage limit reached. "
                        "Please try again after the daily reset."
                    ),
                    "usage": usage,
                    "reset_at": reset_at.isoformat()
                })

                response.headers["Retry-After"] = str(
                    max(1, int(
                        (reset_at - now).total_seconds()
                    ) + 1)
                )

                return response, 429

            g.daily_usage = usage

            return function(*args, **kwargs)

        return wrapper

    return decorator
