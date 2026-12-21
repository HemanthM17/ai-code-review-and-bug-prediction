import sqlite3

from pathlib import Path
from contextlib import closing
from datetime import datetime, timezone


DB_PATH = Path(__file__).resolve().parent / "reviews.db"


PLAN_LIMITS = {
    "free": {
        "review": 5,
        "fix": 3,
        "execute": 15,
        "validate-fix": 2,
        "static-analysis": 10,
        "metrics": 20
    },
    "pro": {
        "review": 50,
        "fix": 30,
        "execute": 100,
        "validate-fix": 20,
        "static-analysis": 100,
        "metrics": 200
    }
}


def initialize_usage_database():

    with closing(sqlite3.connect(DB_PATH, timeout=10)) as conn:

        with conn:

            conn.execute("""
                CREATE TABLE IF NOT EXISTS daily_usage (
                    user_id TEXT NOT NULL,
                    usage_date TEXT NOT NULL,
                    feature TEXT NOT NULL,
                    request_count INTEGER NOT NULL DEFAULT 0
                        CHECK (request_count >= 0),

                    PRIMARY KEY (
                        user_id,
                        usage_date,
                        feature
                    )
                )
            """)

            conn.execute("""
                CREATE TABLE IF NOT EXISTS user_subscriptions (
                    user_id TEXT PRIMARY KEY,

                    plan TEXT NOT NULL DEFAULT 'free'
                        CHECK (plan IN ('free', 'pro'))
                )
            """)


def get_usage_date():
    return datetime.now(timezone.utc).date().isoformat()


def get_user_plan(conn, user_id):

    row = conn.execute("""
        SELECT plan
        FROM user_subscriptions
        WHERE user_id = ?
    """, (user_id,)).fetchone()

    return row[0] if row else "free"


def reserve_usage(user_id, feature):

    usage_date = get_usage_date()

    with closing(sqlite3.connect(DB_PATH, timeout=10)) as conn:

        with conn:

            conn.execute("BEGIN IMMEDIATE")

            plan = get_user_plan(conn, user_id)
            limit = PLAN_LIMITS[plan][feature]

            row = conn.execute("""
                SELECT request_count
                FROM daily_usage
                WHERE user_id = ?
                  AND usage_date = ?
                  AND feature = ?
            """, (
                user_id,
                usage_date,
                feature
            )).fetchone()

            used = row[0] if row else 0

            if used >= limit:

                return {
                    "allowed": False,
                    "plan": plan,
                    "feature": feature,
                    "used": used,
                    "limit": limit,
                    "remaining": 0
                }

            conn.execute("""
                INSERT INTO daily_usage (
                    user_id,
                    usage_date,
                    feature,
                    request_count
                )
                VALUES (?, ?, ?, 1)

                ON CONFLICT (
                    user_id,
                    usage_date,
                    feature
                )

                DO UPDATE SET
                    request_count = request_count + 1
            """, (
                user_id,
                usage_date,
                feature
            ))

            used += 1

            return {
                "allowed": True,
                "plan": plan,
                "feature": feature,
                "used": used,
                "limit": limit,
                "remaining": limit - used
            }


def get_usage_summary(user_id):

    usage_date = get_usage_date()

    with closing(sqlite3.connect(DB_PATH, timeout=10)) as conn:

        conn.execute("BEGIN")

        plan = get_user_plan(conn, user_id)

        rows = conn.execute("""
            SELECT feature, request_count
            FROM daily_usage
            WHERE user_id = ?
              AND usage_date = ?
        """, (
            user_id,
            usage_date
        )).fetchall()

        counts = dict(rows)

        features = {}

        for feature, limit in PLAN_LIMITS[plan].items():

            used = counts.get(feature, 0)

            features[feature] = {
                "used": used,
                "limit": limit,
                "remaining": max(0, limit - used)
            }

        return {
            "plan": plan,
            "date": usage_date,
            "timezone": "UTC",
            "features": features
        }


if __name__ == "__main__":

    initialize_usage_database()

    print("Usage database initialized successfully.")