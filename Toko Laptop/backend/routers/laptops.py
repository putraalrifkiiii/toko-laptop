
from fastapi import APIRouter, Depends, HTTPException
from pymongo.errors import DuplicateKeyError

from lib.auth import require_admin
from lib.db import db
from models.laptop import LaptopCreate, LaptopUpdate, LaptopOut

router = APIRouter(
    prefix="/laptops",
    tags=["laptops"]
)


def to_laptop_model(doc: dict) -> LaptopOut:
    doc.pop("_id", None)
    return LaptopOut(**doc)


@router.get("", response_model=list[LaptopOut])
async def get_laptops(_admin: dict = Depends(require_admin)):
    docs = await db.laptops.find().sort("name", 1).to_list(1000)
    return [to_laptop_model(doc) for doc in docs]


@router.get("/{laptop_id}", response_model=LaptopOut)
async def get_laptop(
    laptop_id: str,
    _admin: dict = Depends(require_admin)
):
    doc = await db.laptops.find_one({"id": laptop_id})

    if not doc:
        raise HTTPException(status_code=404, detail="Laptop tidak ditemukan.")

    return to_laptop_model(doc)


@router.post("", response_model=LaptopOut, status_code=201)
async def create_laptop(
    body: LaptopCreate,
    _admin: dict = Depends(require_admin)
):
    doc = body.model_dump()

    try:
        await db.laptops.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=409,
            detail="ID laptop sudah digunakan."
        )

    return to_laptop_model(doc)


@router.put("/{laptop_id}", response_model=LaptopOut)
async def update_laptop(
    laptop_id: str,
    body: LaptopUpdate,
    _admin: dict = Depends(require_admin)
):
    updates = body.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(
            status_code=422,
            detail="Tidak ada data yang diperbarui."
        )

    if any(value is None for value in updates.values()):
        raise HTTPException(
            status_code=422,
            detail="Field yang dikirim tidak boleh bernilai null."
        )

    result = await db.laptops.update_one(
        {"id": laptop_id},
        {"$set": updates}
    )

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Laptop tidak ditemukan.")

    doc = await db.laptops.find_one({"id": laptop_id})
    return to_laptop_model(doc)


@router.delete("/{laptop_id}")
async def delete_laptop(
    laptop_id: str,
    _admin: dict = Depends(require_admin)
):
    result = await db.laptops.delete_one({"id": laptop_id})

    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Laptop tidak ditemukan.")

    return {
        "message": "Laptop berhasil dihapus.",
        "id": laptop_id
    }
