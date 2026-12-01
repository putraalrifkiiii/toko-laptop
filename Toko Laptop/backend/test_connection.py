
import asyncio
from lib.db import client


async def main():
    try:
        result = await client.admin.command("ping")
        print("KONEKSI MONGODB BERHASIL")
        print(result)
    except Exception as error:
        print("KONEKSI MONGODB GAGAL")
        print(repr(error))
    finally:
        client.close()


asyncio.run(main())
