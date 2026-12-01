
import asyncio

from lib.db import client, db, ensure_indexes
from lib.spk_data import LAPTOPS


async def main():
    await ensure_indexes()

    inserted = 0
    skipped = 0

    for laptop in LAPTOPS:
        result = await db.laptops.update_one(
            {"id": laptop["id"]},
            {"$setOnInsert": laptop},
            upsert=True
        )

        if result.upserted_id:
            inserted += 1
            print(f"[DIBUAT] {laptop['name']}")
        else:
            skipped += 1
            print(f"[DILEWATI] {laptop['name']} (sudah ada)")

    total = await db.laptops.count_documents({})

    print("\n=== SEED SELESAI ===")
    print(f"Data baru: {inserted}")
    print(f"Data dilewati: {skipped}")
    print(f"Total laptop di database: {total}")

    client.close()


if __name__ == "__main__":
    asyncio.run(main())
