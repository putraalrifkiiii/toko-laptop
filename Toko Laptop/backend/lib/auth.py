"""Autentikasi admin TechStore: hash password bcrypt + token JWT (HS256).

- Password hanya disimpan sebagai hash bcrypt (tidak pernah plaintext).
- Token dikirim lewat cookie httpOnly (browser) atau header `Authorization: Bearer`
  (klien API / curl / halaman /docs).
- Role TIDAK disimpan di token: dibaca dari database pada setiap request,
  sehingga perubahan role/penonaktifan akun langsung berlaku.

Environment variable (backend/.env):
    JWT_SECRET            wajib, string acak panjang (min. 32 karakter)
    JWT_EXPIRE_MINUTES    opsional, default 480 (8 jam)
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request

from lib.db import db

COOKIE_NAME = "techstore_admin_token"
JWT_ALGORITHM = "HS256"
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15

# hash pembanding agar waktu respons sama saat email tidak terdaftar (anti user-enumeration)
_DUMMY_HASH = bcrypt.hashpw(b"techstore-dummy-password", bcrypt.gensalt()).decode()


def _jwt_secret() -> str:
    secret = os.environ.get("JWT_SECRET", "")
    if len(secret) < 32:
        raise HTTPException(status_code=500, detail="Konfigurasi server belum lengkap (JWT_SECRET).")
    return secret


def token_ttl_minutes() -> int:
    try:
        return max(5, int(os.environ.get("JWT_EXPIRE_MINUTES", "480")))
    except ValueError:
        return 480


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode()


def verify_password(password: str, password_hash: str | None) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), (password_hash or _DUMMY_HASH).encode())
    except ValueError:
        return False


def create_access_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "typ": "access",
        "iat": now,
        "exp": now + timedelta(minutes=token_ttl_minutes()),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm=JWT_ALGORITHM)


def _extract_token(request: Request) -> str:
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return request.cookies.get(COOKIE_NAME, "")


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(status_code=401, detail=detail, headers={"WWW-Authenticate": "Bearer"})


async def get_current_user(request: Request) -> dict:
    """Dependency: pengguna yang login. 401 jika token tidak ada / tidak sah / kedaluwarsa."""
    token = _extract_token(request)
    if not token:
        raise _unauthorized("Silakan login terlebih dahulu.")
    try:
        claims = jwt.decode(token, _jwt_secret(), algorithms=[JWT_ALGORITHM], options={"require": ["exp", "sub"]})
    except jwt.ExpiredSignatureError:
        raise _unauthorized("Sesi login telah berakhir. Silakan login kembali.")
    except jwt.PyJWTError:
        raise _unauthorized("Token tidak valid.")
    if claims.get("typ") != "access":
        raise _unauthorized("Token tidak valid.")
    user = await db.users.find_one({"id": claims["sub"]}, {"_id": 0, "password_hash": 0})
    if not user or not user.get("is_active", True):
        raise _unauthorized("Akun tidak ditemukan atau dinonaktifkan.")
    return user


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    """Dependency: hanya role admin. 403 untuk pengguna login yang bukan admin."""
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Akses ditolak. Hanya admin yang dapat melakukan aksi ini.")
    return user
