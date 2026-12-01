
import asyncio
import json
from pathlib import Path

from lib.db import client, db, ensure_indexes


DATA_FILE = Path(__file__).parent / "data" / "catalog.json"


async def migrate():
    if not DATA_FILE.exists():
        raise FileNotFoundError(
            f"File katalog tidak ditemukan: {DATA_FILE}"
        )

    with open(DATA_FILE, "r", encoding="utf-8") as file:
        catalog = json.load(file)

    products = catalog.get("products", [])
    categories = catalog.get("categories", [])

    await ensure_indexes()

    product_inserted = 0
    product_skipped = 0

    for product in products:
        result = await db.products.update_one(
            {"id": product["id"]},
            {"$setOnInsert": product},
            upsert=True,
        )

        if result.upserted_id:
            product_inserted += 1
            print(f"[PRODUK DITAMBAHKAN] {product['name']}")
        else:
            product_skipped += 1
            print(f"[PRODUK SUDAH ADA] {product['name']}")

    category_inserted = 0
    category_skipped = 0

    for category in categories:
        result = await db.categories.update_one(
            {"slug": category["slug"]},
            {"$setOnInsert": category},
            upsert=True,
        )

        if result.upserted_id:
            category_inserted += 1
            print(f"[KATEGORI DITAMBAHKAN] {category['label']}")
        else:
            category_skipped += 1
            print(f"[KATEGORI SUDAH ADA] {category['label']}")

    total_products = await db.products.count_documents({})
    total_categories = await db.categories.count_documents({})

    print("\n========== MIGRASI SELESAI ==========")
    print(f"Produk baru       : {product_inserted}")
    print(f"Produk dilewati   : {product_skipped}")
    print(f"Total produk      : {total_products}")
    print(f"Kategori baru     : {category_inserted}")
    print(f"Kategori dilewati : {category_skipped}")
    print(f"Total kategori    : {total_categories}")


if __name__ == "__main__":
    try:
        asyncio.run(migrate())
    finally:
        client.close()
