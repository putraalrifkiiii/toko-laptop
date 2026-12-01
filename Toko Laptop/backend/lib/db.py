
"""Shared MongoDB connection for TechStore."""

import logging
import os
from pathlib import Path
from urllib.parse import (
    parse_qsl,
    quote_plus,
    unquote,
    urlencode,
    urlsplit,
)

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

logger = logging.getLogger(__name__)


def build_mongo_url() -> str:
    original_url = os.environ["MONGO_URL"]

    # Jika sudah menggunakan koneksi mongodb://,
    # gunakan langsung.
    if not original_url.startswith("mongodb+srv://"):
        return original_url

    parsed = urlsplit(original_url)

    username = quote_plus(unquote(parsed.username or ""))
    password = quote_plus(unquote(parsed.password or ""))

    # Host hasil DNS SRV yang sudah berhasil diuji.
    hosts = [
        "ac-ja7hjg0-shard-00-00.ffyyycv.mongodb.net:27017",
        "ac-ja7hjg0-shard-00-01.ffyyycv.mongodb.net:27017",
        "ac-ja7hjg0-shard-00-02.ffyyycv.mongodb.net:27017",
    ]

    options = dict(parse_qsl(parsed.query))

    # Konfigurasi dari DNS TXT Atlas.
    options["authSource"] = "admin"
    options["replicaSet"] = "atlas-9zd7rk-shard-0"
    options["tls"] = "true"

    credentials = f"{username}:{password}@"

    return (
        f"mongodb://{credentials}"
        f"{','.join(hosts)}/?{urlencode(options)}"
    )


mongo_url = build_mongo_url()

client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]


INDEXES: dict[str, list[IndexModel]] = {
    "status_checks": [
        IndexModel(
            [("timestamp", DESCENDING)],
            name="timestamp_desc",
        ),
    ],
    "spk_profiles": [
        IndexModel(
            [("key", ASCENDING)],
            name="key",
            unique=True,
        ),
    ],
    "users": [
        IndexModel(
            [("email", ASCENDING)],
            name="email",
            unique=True,
        ),
        IndexModel(
            [("id", ASCENDING)],
            name="id",
            unique=True,
        ),
    ],
    "laptops": [
        IndexModel(
            [("id", ASCENDING)],
            name="id",
            unique=True,
        ),
    ],
    "products": [
        IndexModel(
            [("id", ASCENDING)],
            name="id",
            unique=True,
        ),
        IndexModel(
            [("category", ASCENDING), ("name", ASCENDING)],
            name="category_name",
        ),
    ],
    "categories": [
        IndexModel(
            [("slug", ASCENDING)],
            name="slug",
            unique=True,
        ),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error(
                    "ensure_indexes(%s.%s): %s",
                    collection,
                    model.document["name"],
                    exc,
                )
