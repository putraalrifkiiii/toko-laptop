
import asyncio
from lib.db import db, client


async def main():
    try:
        product_count = await db.products.count_documents({})
        category_count = await db.categories.count_documents({})

        print("=== VERIFIKASI KATALOG ===")
        print(f"Total produk   : {product_count}")
        print(f"Total kategori : {category_count}")

        print("\n=== PRODUK PER KATEGORI ===")
        for category in await db.categories.find().to_list(100):
            count = await db.products.count_documents({
                "category": category["slug"]
            })
            print(f"{category['label']}: {count}")

    finally:
        client.close()


asyncio.run(main())
