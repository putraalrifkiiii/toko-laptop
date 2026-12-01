"""Isi data awal 4 profil bobot AHP dari preset (aman dijalankan ulang).

Pemakaian (dari folder backend):
    python seed.py           # hanya mengisi profil yang belum ada
    python seed.py --reset   # menimpa keempat profil kembali ke preset
"""

import asyncio
import sys

from lib.db import client, db, ensure_indexes
from lib.spk_data import PROFILE_KEYS
from routers.spk import default_profile_doc


async def main(reset: bool) -> None:
    await ensure_indexes()
    for key in PROFILE_KEYS:
        doc = default_profile_doc(key)
        if reset:
            await db.spk_profiles.update_one({"key": key}, {"$set": doc}, upsert=True)
            print(f"[reset]   {key}: CR = {doc['consistency']['cr']:.4f}")
            continue
        result = await db.spk_profiles.update_one({"key": key}, {"$setOnInsert": doc}, upsert=True)
        status = "dibuat " if result.upserted_id else "dilewati (sudah ada)"
        print(f"[{status}] {key}")
    client.close()


if __name__ == "__main__":
    asyncio.run(main(reset="--reset" in sys.argv))
