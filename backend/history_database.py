
import sqlite3
from pathlib import Path
from contextlib import closing


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "reviews.db"


def initialize_history_database():

    with closing(sqlite3.connect(DB_PATH, timeout=10)) as connection:

        with connection:

            connection.execute("""
                CREATE TABLE IF NOT EXISTS review_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,

                    user_id TEXT NOT NULL,

                    language TEXT NOT NULL,

                    quality_score INTEGER NOT NULL
                        CHECK (quality_score BETWEEN 0 AND 100),

                    critical_count INTEGER NOT NULL DEFAULT 0
                        CHECK (critical_count >= 0),

                    warning_count INTEGER NOT NULL DEFAULT 0
                        CHECK (warning_count >= 0),

                    info_count INTEGER NOT NULL DEFAULT 0
                        CHECK (info_count >= 0),

                    analysis_json TEXT NOT NULL,

                    created_at TEXT NOT NULL
                )
            """)

            connection.execute("""
                CREATE INDEX IF NOT EXISTS idx_history_user_date
                ON review_history (user_id, created_at DESC)
            """)

            connection.execute("""
                CREATE INDEX IF NOT EXISTS idx_history_user_language
                ON review_history (user_id, language)
            """)


if __name__ == "__main__":

    initialize_history_database()

    print("Review history database initialized successfully.")
