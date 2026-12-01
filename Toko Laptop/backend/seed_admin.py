"""Buat / perbarui akun admin awal secara aman dari environment variable.

Tidak ada registrasi admin publik — akun HANYA dibuat lewat script ini.
Password tidak pernah dicetak dan hanya disimpan sebagai hash bcrypt.

Pemakaian (dari folder backend, setelah mengisi backend/.env):
    python seed_admin.py                     # buat admin dari ADMIN_EMAIL + ADMIN_PASSWORD
    python seed_admin.py --reset-password    # admin sudah ada: ganti password dari ADMIN_PASSWORD
    python seed_admin.py --member            # (pengujian) akun non-admin dari MEMBER_EMAIL + MEMBER_PASSWORD
"""

import asyncio
import os
import re
import sys
import uuid
from datetime import datetime, timezone

from lib.auth import hash_password
from lib.db import client, db, ensure_indexes

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MIN_PASSWORD_LENGTH = 10


def _fail(message: str) -> None:
    print(f"GAGAL: {message}")
    sys.exit(1)


async def main() -> None:
    member = "--member" in sys.argv
    reset_password = "--reset-password" in sys.argv
    prefix = "MEMBER" if member else "ADMIN"
    role = "member" if member else "admin"

    email = os.environ.get(f"{prefix}_EMAIL", "").strip().lower()
    password = os.environ.get(f"{prefix}_PASSWORD", "")
    if not EMAIL_RE.match(email):
        _fail(f"{prefix}_EMAIL belum diisi atau formatnya tidak valid di backend/.env.")
    if len(password) < MIN_PASSWORD_LENGTH:
        _fail(f"{prefix}_PASSWORD wajib diisi, minimal {MIN_PASSWORD_LENGTH} karakter.")
    if len(password.encode("utf-8")) > 72:
        _fail(f"{prefix}_PASSWORD maksimal 72 byte (batas bcrypt).")

    await ensure_indexes()
    now = datetime.now(timezone.utc)
    existing = await db.users.find_one({"email": email})
    if existing:
        update: dict = {"role": role, "is_active": True, "updated_at": now}
        if reset_password:
            update.update({"password_hash": hash_password(password), "failed_attempts": 0, "locked_until": None})
        await db.users.update_one({"id": existing["id"]}, {"$set": update})
        note = "password diperbarui" if reset_password else "password tidak diubah (pakai --reset-password)"
        print(f"[diperbarui] {email} sebagai {role}; {note}.")
    else:
        await db.users.insert_one(
            {
                "id": str(uuid.uuid4()),
                "email": email,
                "password_hash": hash_password(password),
                "role": role,
                "is_active": True,
                "failed_attempts": 0,
                "locked_until": None,
                "created_at": now,
                "updated_at": now,
            }
        )
        print(f"[dibuat] {email} sebagai {role}.")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
