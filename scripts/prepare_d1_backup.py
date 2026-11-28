#!/usr/bin/env python3
"""Prepare a privacy-safe, locally restorable D1 SQL backup."""
import argparse
import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

EXCLUDED_TABLES = ("sessions", "oauth_states")
SANITIZED_COLUMNS = {"staff_sync_state": ("lease_token", "lease_expires_at")}


def quote_identifier(value: str) -> str:
    return '"' + value.replace('"', '""') + '"'


def check_database(connection: sqlite3.Connection) -> None:
    integrity = connection.execute("PRAGMA integrity_check").fetchone()[0]
    if integrity != "ok":
        raise RuntimeError(f"SQLite integrity_check failed: {integrity}")
    violations = connection.execute("PRAGMA foreign_key_check").fetchall()
    if violations:
        raise RuntimeError(f"SQLite foreign_key_check found {len(violations)} violation(s)")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--metadata", required=True)
    args = parser.parse_args()

    source_sql = Path(args.input).read_text(encoding="utf-8")
    db = sqlite3.connect(":memory:")
    db.executescript(source_sql)
    db.execute("PRAGMA foreign_keys = ON")

    for table in EXCLUDED_TABLES:
        exists = db.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)
        ).fetchone()
        if exists:
            db.execute(f"DROP TABLE {quote_identifier(table)}")

    # Do not restore an in-flight sync lease from an old backup.
    sanitized_columns = []
    for table, columns in SANITIZED_COLUMNS.items():
        exists = db.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)
        ).fetchone()
        if not exists:
            continue
        present = {
            row[1] for row in db.execute(
                f"PRAGMA table_info({quote_identifier(table)})"
            )
        }
        for column in columns:
            if column in present:
                db.execute(
                    f"UPDATE {quote_identifier(table)} SET {quote_identifier(column)}=NULL"
                )
                sanitized_columns.append(f"{table}.{column}")

    db.commit()
    check_database(db)

    tables = [
        row[0]
        for row in db.execute(
            "SELECT name FROM sqlite_master WHERE type='table' "
            "AND name NOT LIKE 'sqlite_%' ORDER BY name"
        )
    ]
    if not tables:
        raise RuntimeError("Export contains no application tables")

    row_counts = {
        table: db.execute(
            f"SELECT COUNT(*) FROM {quote_identifier(table)}"
        ).fetchone()[0]
        for table in tables
    }
    row_count = sum(row_counts.values())

    # Wrangler D1 executes SQL files inside its own transaction; sqlite3.iterdump()
    # emits BEGIN/COMMIT wrappers that D1 rejects as nested transactions.
    dump_statements = [
        statement
        for statement in db.iterdump()
        if statement.strip().upper() not in {"BEGIN TRANSACTION;", "COMMIT;"}
    ]
    # iterdump() groups each table's CREATE and INSERT together. Reorder all
    # table definitions ahead of every row so child tables can be populated
    # before parent rows (with foreign keys deferred until transaction commit).
    table_definitions = [
        statement for statement in dump_statements
        if statement.lstrip().upper().startswith("CREATE TABLE")
    ]
    data_statements = [
        statement for statement in dump_statements
        if statement.lstrip().upper().startswith(("INSERT INTO", "DELETE FROM"))
    ]
    other_statements = [
        statement for statement in dump_statements
        if not statement.lstrip().upper().startswith(
            ("CREATE TABLE", "INSERT INTO", "DELETE FROM")
        )
    ]
    dump_statements = table_definitions + data_statements + other_statements
    dump = "PRAGMA defer_foreign_keys = ON;\n" + "\n".join(dump_statements) + "\n"
    restored = sqlite3.connect(":memory:")
    restored.execute("PRAGMA foreign_keys = ON")
    # D1 imports SQL files transactionally; mirror that behavior so deferred
    # foreign keys are checked at the end, even when child tables sort first.
    restored.executescript("BEGIN TRANSACTION;\n" + dump + "\nCOMMIT;")
    check_database(restored)

    restored_tables = {
        row[0]
        for row in restored.execute(
            "SELECT name FROM sqlite_master WHERE type='table' "
            "AND name NOT LIKE 'sqlite_%'"
        )
    }
    if restored_tables != set(tables):
        raise RuntimeError("Restored table set does not match sanitized source")
    restored_row_counts = {
        table: restored.execute(
            f"SELECT COUNT(*) FROM {quote_identifier(table)}"
        ).fetchone()[0]
        for table in tables
    }
    if restored_row_counts != row_counts:
        raise RuntimeError("Restored per-table row counts do not match sanitized source")
    if any(table in restored_tables for table in EXCLUDED_TABLES):
        raise RuntimeError("Session or OAuth state table leaked into backup")

    Path(args.output).write_text(dump, encoding="utf-8")
    metadata = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "source_commit": os.environ.get("GITHUB_SHA", "unknown"),
        "table_count": len(tables),
        "row_count": row_count,
        "row_count_check": "ok",
        "excluded_tables": list(EXCLUDED_TABLES),
        "sanitized_columns": sanitized_columns,
        "integrity_check": "ok",
        "foreign_key_check": "ok",
        "local_restore_check": "ok",
    }
    Path(args.metadata).write_text(
        json.dumps(metadata, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        json.dumps(
            {
                "table_count": len(tables),
                "row_count": row_count,
                "integrity_check": "ok",
                "local_restore_check": "ok",
            }
        )
    )


if __name__ == "__main__":
    main()
