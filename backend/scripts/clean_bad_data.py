"""Safely identify and optionally remove malformed comparison documents.

The script is read-only by default. Deletion requires both --execute and --yes.
"""

import argparse
import asyncio
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient


BACKEND_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND_DIR / ".env")

COLLECTIONS = ("cmp_brands", "cmp_categories", "cmp_devices")
NULL_FIELD_QUERY = {"id": {"$type": 10}}


def redact_mongo_url(url: str) -> str:
    """Hide credentials before a MongoDB URL is written to the console."""
    try:
        parsed = urlsplit(url)
        if parsed.username is None and parsed.password is None:
            return url
        hostname = parsed.hostname or ""
        if ":" in hostname and not hostname.startswith("["):
            hostname = f"[{hostname}]"
        host = f"{hostname}:{parsed.port}" if parsed.port else hostname
        return urlunsplit((parsed.scheme, host, parsed.path, parsed.query, parsed.fragment))
    except ValueError:
        return "<redacted MongoDB URL>"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Find documents whose id field is explicitly BSON null."
    )
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Delete the reported documents. Without this flag the script only reports counts.",
    )
    parser.add_argument(
        "--yes",
        action="store_true",
        help="Confirm deletion. Required together with --execute.",
    )
    return parser.parse_args()


async def clean(execute: bool) -> int:
    mongo_url = os.getenv("MONGODB_URL")
    db_name = os.getenv("DB_NAME")
    if not mongo_url:
        raise RuntimeError("MONGODB_URL is required; refusing to use a default database.")
    if not db_name:
        raise RuntimeError("DB_NAME is required; refusing to use a default database.")

    client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=5000)
    try:
        await client.admin.command("ping")
        db = client[db_name]
        print(f"Connected to MongoDB at {redact_mongo_url(mongo_url)} - DB: {db_name}")

        total = 0
        for collection_name in COLLECTIONS:
            collection = db[collection_name]
            count = await collection.count_documents(NULL_FIELD_QUERY)
            total += count
            action = "Deleted" if execute else "Found"
            print(f"[{collection_name}] {action} {count} documents with id explicitly set to null")
            if execute and count:
                result = await collection.delete_many(NULL_FIELD_QUERY)
                if result.deleted_count != count:
                    raise RuntimeError(
                        f"[{collection_name}] expected to delete {count}, "
                        f"deleted {result.deleted_count}"
                    )

        if execute:
            print(f"Cleanup complete. Deleted {total} documents.")
        else:
            print(f"Dry run complete. {total} documents would be deleted.")
        return total
    finally:
        client.close()


def main() -> None:
    args = parse_args()
    if args.yes and not args.execute:
        raise SystemExit("--yes can only be used together with --execute.")
    if args.execute and not args.yes:
        raise SystemExit("Deletion is disabled unless both --execute and --yes are provided.")

    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(clean(execute=args.execute))


if __name__ == "__main__":
    main()
