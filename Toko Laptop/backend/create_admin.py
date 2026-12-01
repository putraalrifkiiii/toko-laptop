
import asyncio
import getpass
from uuid import uuid4

import bcrypt

from lib.db import db, client


async def create_admin():
    try:
        # Pastikan MongoDB bisa diakses
        await client.admin.command("ping")

        email = input("Email admin: ").strip().lower()
        password = getpass.getpass("Password admin: ")
        confirm = getpass.getpass("Ulangi password: ")

        if not email or "@" not in email:
            print("Email tidak valid.")
            return

        if not password or len(password) > 128:
            print("Password harus 1-128 karakter.")
            return

        if password != confirm:
            print("Password tidak cocok.")
            return

        existing = await db.users.find_one({"email": email})

        if existing:
            print("Email sudah terdaftar. Tidak membuat akun duplikat.")
            return

        password_hash = bcrypt.hashpw(
            password.encode("utf-8"),
            bcrypt.gensalt()
        ).decode("utf-8")

        user = {
            "id": str(uuid4()),
            "email": email,
            "password_hash": password_hash,
            "role": "admin",
            "is_active": True,
            "failed_attempts": 0,
            "locked_until": None,
            "last_login_at": None,
        }

        await db.users.insert_one(user)

        print("\nAkun admin berhasil dibuat!")
        print("Email:", email)

    except Exception as exc:
        print("Gagal membuat akun admin:", exc)

    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(create_admin())
