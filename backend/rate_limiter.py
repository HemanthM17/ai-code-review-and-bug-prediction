
import os

from flask import g, jsonify
from flask_limiter import Limiter


def get_user_key():
    user_id = getattr(g, "user_id", None)

    if not user_id:
        raise RuntimeError("Verified user identity required.")

    return f"user:{user_id}"


limiter = Limiter(
    key_func=get_user_key,
    default_limits=[],
    storage_uri=os.getenv(
        "RATE_LIMIT_STORAGE_URI",
        "memory://"
    ),
    strategy="moving-window",
    headers_enabled=True
)


history_limit = limiter.shared_limit(
    "30 per minute",
    scope="review-history"
)


def initialize_rate_limiter(app):

    limiter.init_app(app)

    @app.errorhandler(429)
    def rate_limit_exceeded(error):
        return jsonify({
            "status": "error",
            "error": (
                "Too many requests. Please wait "
                "before trying again."
            ),
            "code": "RATE_LIMIT_EXCEEDED"
        }), 429
