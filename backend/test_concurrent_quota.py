import sqlite3
import tempfile
import unittest
import threading
from contextlib import closing

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

import usage_database as db


class ConcurrentQuotaTests(unittest.TestCase):

    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()

        self.db_path = (
            Path(self.temp_dir.name) / "test_usage.db"
        )

        self.db_patch = patch.object(
            db, "DB_PATH", self.db_path
        )

        self.db_patch.start()

        self.addCleanup(self.temp_dir.cleanup)
        self.addCleanup(self.db_patch.stop)

        db.initialize_usage_database()

    def concurrent_requests(
        self, user_id, feature, total
    ):
        barrier = threading.Barrier(total)

        def request(_):
            barrier.wait(timeout=30)

            return db.reserve_usage(
                user_id, feature
            )

        with ThreadPoolExecutor(
            max_workers=total
        ) as executor:

            return list(
                executor.map(request, range(total))
            )

    def verify_results(
        self, results, expected_allowed,
        expected_denied
    ):
        allowed = sum(
            result["allowed"]
            for result in results
        )

        denied = len(results) - allowed

        self.assertEqual(
            allowed, expected_allowed
        )

        self.assertEqual(
            denied, expected_denied
        )

        print(
            f"\nAllowed: {allowed} | "
            f"Denied: {denied}",
            flush=True
        )

    def test_free_review_limit(self):

        results = self.concurrent_requests(
            "free-user", "review", 20
        )

        self.verify_results(results, 5, 15)

        summary = db.get_usage_summary(
            "free-user"
        )

        self.assertEqual(
            summary["features"]["review"]["used"],
            5
        )

    def test_free_fix_limit(self):

        results = self.concurrent_requests(
            "free-user", "fix", 20
        )

        self.verify_results(results, 3, 17)

        summary = db.get_usage_summary(
            "free-user"
        )

        self.assertEqual(
            summary["features"]["fix"]["used"],
            3
        )

    def test_auto_fix_limit(self):

        results = self.concurrent_requests(
            "free-user", "validate-fix", 20
        )

        self.verify_results(results, 2, 18)

        summary = db.get_usage_summary(
            "free-user"
        )

        self.assertEqual(
            summary["features"]["validate-fix"]["used"],
            2
        )

    def test_last_remaining_request(self):

        for _ in range(19):
            result = db.reserve_usage(
                "free-user", "metrics"
            )

            self.assertTrue(result["allowed"])

        results = self.concurrent_requests(
            "free-user", "metrics", 20
        )

        self.verify_results(results, 1, 19)

        summary = db.get_usage_summary(
            "free-user"
        )

        self.assertEqual(
            summary["features"]["metrics"]["used"],
            20
        )

    def test_pro_review_limit(self):

        with closing(sqlite3.connect(self.db_path)) as conn, conn:

            conn.execute(
                """
                INSERT INTO user_subscriptions
                    (user_id, plan)
                VALUES (?, ?)
                """,
                ("pro-user", "pro")
            )

        for _ in range(45):

            result = db.reserve_usage(
                "pro-user", "review"
            )

            self.assertTrue(result["allowed"])

        results = self.concurrent_requests(
            "pro-user", "review", 20
        )

        self.verify_results(results, 5, 15)

        summary = db.get_usage_summary(
            "pro-user"
        )

        self.assertEqual(summary["plan"], "pro")

        self.assertEqual(
            summary["features"]["review"]["used"],
            50
        )

    def test_user_isolation(self):

        users = ["user-a", "user-b"] * 10

        barrier = threading.Barrier(len(users))

        def request(user_id):
            barrier.wait(timeout=30)

            return (
                user_id,
                db.reserve_usage(
                    user_id, "review"
                )
            )

        with ThreadPoolExecutor(
            max_workers=len(users)
        ) as executor:

            results = list(
                executor.map(request, users)
            )

        for user_id in ["user-a", "user-b"]:

            user_results = [
                result
                for uid, result in results
                if uid == user_id
            ]

            self.verify_results(
                user_results, 5, 5
            )

            summary = db.get_usage_summary(
                user_id
            )

            self.assertEqual(
                summary["features"]["review"]["used"],
                5
            )

    def test_feature_isolation(self):

        for _ in range(5):

            db.reserve_usage(
                "free-user", "review"
            )

        review = db.reserve_usage(
            "free-user", "review"
        )

        fix = db.reserve_usage(
            "free-user", "fix"
        )

        self.assertFalse(review["allowed"])
        self.assertTrue(fix["allowed"])

    def test_daily_reset(self):

        with patch.object(
            db,
            "get_usage_date",
            return_value="2026-12-20"
        ):

            for _ in range(5):

                db.reserve_usage(
                    "free-user", "review"
                )

            self.assertFalse(
                db.reserve_usage(
                    "free-user", "review"
                )["allowed"]
            )

        with patch.object(
            db,
            "get_usage_date",
            return_value="2026-12-21"
        ):

            result = db.reserve_usage(
                "free-user", "review"
            )

            self.assertTrue(result["allowed"])
            self.assertEqual(result["used"], 1)
            self.assertEqual(result["remaining"], 4)


if __name__ == "__main__":

    unittest.main(verbosity=2)
