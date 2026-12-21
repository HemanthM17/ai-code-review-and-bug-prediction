import os
import tempfile
import threading
import unittest

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch, Mock

from flask import Flask, jsonify, g

import usage_database as db

from auth_service import require_auth
from usage_limiter import require_daily_quota
from rate_limiter import limiter, initialize_rate_limiter


class HTTPQuotaTests(unittest.TestCase):

    def setUp(self):

        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)

        self.db_patch = patch.object(
            db,
            "DB_PATH",
            Path(self.temp_dir.name) / "test_http.db"
        )

        self.db_patch.start()
        self.addCleanup(self.db_patch.stop)

        db.initialize_usage_database()

        self.env_patch = patch.dict(
            os.environ,
            {
                "SUPABASE_URL": "https://test.invalid",
                "SUPABASE_PUBLISHABLE_KEY": "test-key"
            }
        )

        self.env_patch.start()
        self.addCleanup(self.env_patch.stop)

        self.auth_patch = patch(
            "auth_service.requests.get",
            side_effect=self.mock_auth
        )

        self.auth_patch.start()
        self.addCleanup(self.auth_patch.stop)

        self.app = Flask(__name__)

        self.app.config.update(
            TESTING=True,
            RATELIMIT_STORAGE_URI="memory://"
        )

        initialize_rate_limiter(self.app)

        limiter.reset()

        @self.app.route("/test/metrics", methods=["POST"])
        @require_auth
        @limiter.limit("15 per minute")
        @require_daily_quota("metrics")
        def test_metrics():

            return jsonify({
                "status": "success",
                "usage": g.daily_usage
            })

    @staticmethod
    def mock_auth(url, headers, **kwargs):

        response = Mock()

        token = headers.get(
            "Authorization", ""
        )

        users = {
            "Bearer token-a": "user-a",
            "Bearer token-b": "user-b"
        }

        if token in users:

            response.status_code = 200

            response.json.return_value = {
                "id": users[token]
            }

        else:

            response.status_code = 401

            response.json.return_value = {
                "error": "Invalid token"
            }

        return response

    def send_request(self, token=None):

        headers = {}

        if token:
            headers["Authorization"] = (
                f"Bearer {token}"
            )

        with self.app.test_client() as client:

            response = client.post(
                "/test/metrics",
                headers=headers,
                json={}
            )

            return {
                "status": response.status_code,
                "body": response.get_json()
            }

    def concurrent_requests(self, tokens):

        barrier = threading.Barrier(len(tokens))

        def request(token):

            barrier.wait(timeout=30)

            return self.send_request(token)

        with ThreadPoolExecutor(
            max_workers=len(tokens)
        ) as executor:

            return list(
                executor.map(request, tokens)
            )

    def test_missing_token(self):

        result = self.send_request()

        self.assertEqual(result["status"], 401)

    def test_invalid_token(self):

        result = self.send_request("invalid-token")

        self.assertEqual(result["status"], 401)

        summary = db.get_usage_summary("user-a")

        self.assertEqual(
            summary["features"]["metrics"]["used"],
            0
        )

    def test_authenticated_request(self):

        result = self.send_request("token-a")

        self.assertEqual(result["status"], 200)

        self.assertEqual(
            result["body"]["usage"]["used"],
            1
        )

    def test_concurrent_daily_quota(self):

        for _ in range(19):

            result = db.reserve_usage(
                "user-a", "metrics"
            )

            self.assertTrue(result["allowed"])

        results = self.concurrent_requests(
            ["token-a"] * 10
        )

        allowed = sum(
            r["status"] == 200
            for r in results
        )

        denied = sum(
            r["status"] == 429
            and r["body"].get("code")
            == "DAILY_QUOTA_EXCEEDED"
            for r in results
        )

        print(
            f"\nDaily quota: "
            f"{allowed} allowed, {denied} denied"
        )

        self.assertEqual(allowed, 1)
        self.assertEqual(denied, 9)

        summary = db.get_usage_summary("user-a")

        self.assertEqual(
            summary["features"]["metrics"]["used"],
            20
        )

    def test_concurrent_rate_limit(self):

        results = self.concurrent_requests(
            ["token-a"] * 20
        )

        allowed = sum(
            r["status"] == 200
            for r in results
        )

        denied = sum(
            r["status"] == 429
            and r["body"].get("code")
            == "RATE_LIMIT_EXCEEDED"
            for r in results
        )

        print(
            f"\nRate limit: "
            f"{allowed} allowed, {denied} denied"
        )

        self.assertEqual(allowed, 15)
        self.assertEqual(denied, 5)

        summary = db.get_usage_summary("user-a")

        self.assertEqual(
            summary["features"]["metrics"]["used"],
            15
        )

    def test_concurrent_user_isolation(self):

        results = self.concurrent_requests(
            ["token-a", "token-b"] * 5
        )

        self.assertTrue(
            all(r["status"] == 200 for r in results)
        )

        for user_id in ["user-a", "user-b"]:

            summary = db.get_usage_summary(user_id)

            self.assertEqual(
                summary["features"]["metrics"]["used"],
                5
            )

    def test_database_failure(self):

        with patch(
            "usage_limiter.reserve_usage",
            side_effect=db.sqlite3.OperationalError(
                "Simulated database failure"
            )
        ):

            result = self.send_request("token-a")

        self.assertEqual(result["status"], 503)

        self.assertEqual(
            result["body"]["code"],
            "USAGE_SERVICE_UNAVAILABLE"
        )


if __name__ == "__main__":

    unittest.main(verbosity=2)