import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from .seed import seed

DEFAULT_PATH = Path(__file__).resolve().parent / "data" / "nursery.db"


@contextmanager
def connection(path, *, write=False):
    db = sqlite3.connect(path, timeout=5, isolation_level=None)
    db.row_factory = sqlite3.Row
    try:
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("BEGIN IMMEDIATE" if write else "BEGIN")
        yield db
        db.commit()
    finally:
        db.close()  # SQLite rolls back any uncommitted transaction.


def initialize():
    path = Path(os.environ.get("PLANT_IT_DB", DEFAULT_PATH)).resolve()
    path.parent.mkdir(parents=True, exist_ok=True)
    with connection(path, write=True) as db:
        version = db.execute("PRAGMA user_version").fetchone()[0]
        if version == 0:
            for statement in Path(__file__).with_name("schema.sql").read_text().split(";"):
                if statement.strip():
                    db.execute(statement)
            seed(db)
            version = 1
        if version == 1:
            for statement in Path(__file__).with_name("migrate_v2.sql").read_text().split(";"):
                if statement.strip():
                    db.execute(statement)
            db.execute("PRAGMA user_version = 2")
        elif version != 2:
            raise RuntimeError("Unsupported nursery database version")
    return path
