
"""Endpoint autentikasi admin: login, logout, me. Tidak ada registrasi publik."""

import re
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from lib.auth import (
    COOKIE_NAME,
    LOCKOUT_MINUTES,
    MAX_FAILED_ATTEMPTS,
    create_access_token,
    get_current_user,
    token_ttl_minutes,
    verify_password,
)
from lib.db import db
from models.auth import LoginRequest, LoginResponse, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
INVALID_LOGIN = "Email atau password salah."


def _is_https(request: Request) -> bool:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    return proto.split(",")[0].strip() == "https"


def _as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


@router.post("/login", response_model=LoginResponse)
async def login(body: LoginRequest, request: Request, response: Response):
    email = body.email.strip().lower()

    if not EMAIL_RE.match(email):
        raise HTTPException(
            status_code=422,
            detail="Format email tidak valid.",
        )

    user = await db.users.find_one({"email": email})
    now = datetime.now(timezone.utc)

    locked_until = _as_utc(user.get("locked_until")) if user else None

    if locked_until and locked_until > now:
        minutes = max(
            1,
            int((locked_until - now).total_seconds() // 60) + 1,
        )
        raise HTTPException(
            status_code=429,
            detail=f"Terlalu banyak percobaan login gagal. Coba lagi dalam {minutes} menit.",
        )

    password_ok = verify_password(
        body.password,
        user.get("password_hash") if user else None,
    )

    if not user or not password_ok or not user.get("is_active", True):
        if user:
            failed = int(user.get("failed_attempts", 0)) + 1
            update: dict = {"failed_attempts": failed}

            if failed >= MAX_FAILED_ATTEMPTS:
                update = {
                    "failed_attempts": 0,
                    "locked_until": now + timedelta(minutes=LOCKOUT_MINUTES),
                }

            await db.users.update_one(
                {"id": user["id"]},
                {"$set": update},
            )

        raise HTTPException(
            status_code=401,
            detail=INVALID_LOGIN,
        )

    await db.users.update_one(
        {"id": user["id"]},
        {
            "$set": {
                "failed_attempts": 0,
                "locked_until": None,
                "last_login_at": now,
            }
        },
    )

    token = create_access_token(user["id"])
    ttl_seconds = token_ttl_minutes() * 60

    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=ttl_seconds,
        httponly=True,
        secure=True,
        samesite="none",
        path="/api",
    )

    return LoginResponse(
        user=UserOut(
            id=user["id"],
            email=user["email"],
            role=user["role"],
        ),
        access_token=token,
        expires_in=ttl_seconds,
    )


@router.post("/logout")
async def logout(request: Request, response: Response):
    response.delete_cookie(
        key=COOKIE_NAME,
        path="/api",
        httponly=True,
        secure=True,
        samesite="none",
    )

    return {"ok": True}


@router.get("/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return UserOut(
        id=user["id"],
        email=user["email"],
        role=user["role"],
    )
