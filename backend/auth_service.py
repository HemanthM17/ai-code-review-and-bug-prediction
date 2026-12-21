
import os
from functools import wraps

import requests
from flask import request, jsonify, g


def require_auth(function):

    @wraps(function)
    def decorated(*args, **kwargs):

        supabase_url = os.getenv(
            "SUPABASE_URL", ""
        ).strip().rstrip("/")

        supabase_key = os.getenv(
            "SUPABASE_PUBLISHABLE_KEY", ""
        ).strip()

        if not supabase_url or not supabase_key:
            return jsonify({
                "status": "error",
                "error": "Authentication service is not configured."
            }), 503

        authorization = request.headers.get(
            "Authorization", ""
        )

        parts = authorization.split()

        if (
            len(parts) != 2
            or parts[0].lower() != "bearer"
        ):
            return jsonify({
                "status": "error",
                "error": "Authentication required."
            }), 401

        token = parts[1]

        try:
            response = requests.get(
                f"{supabase_url}/auth/v1/user",
                headers={
                    "apikey": supabase_key,
                    "Authorization": f"Bearer {token}"
                },
                timeout=10,
                allow_redirects=False
            )

            if response.status_code in (400, 401, 403):
                return jsonify({
                    "status": "error",
                    "error": "Invalid or expired session."
                }), 401

            if response.status_code != 200:
                return jsonify({
                    "status": "error",
                    "error": "Authentication service unavailable."
                }), 503

            user = response.json()

            if not isinstance(user, dict):
                raise ValueError("Invalid user response")

            user_id = user.get("id")

            if not isinstance(user_id, str) or not user_id:
                return jsonify({
                    "status": "error",
                    "error": "Unable to verify user identity."
                }), 401

            g.user_id = user_id

        except (requests.RequestException, ValueError):
            return jsonify({
                "status": "error",
                "error": "Unable to verify authentication."
            }), 503

        return function(*args, **kwargs)

    return decorated
