"""Model Pydantic untuk autentikasi admin."""

from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    id: str
    email: str
    role: str


class LoginResponse(BaseModel):
    user: UserOut
    # untuk klien API (curl, /docs). Frontend TIDAK memakainya — browser memakai cookie httpOnly.
    access_token: str
    token_type: str = "bearer"
    expires_in: int
