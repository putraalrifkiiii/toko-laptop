
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pymongo.errors import DuplicateKeyError

from lib.auth import require_admin
from lib.db import db


router = APIRouter(tags=["catalog"])


def clean_document(doc: dict) -> dict:
    """Menghapus MongoDB internal ID dari response."""
    doc.pop("_id", None)
    return doc


async def validate_category(category_slug: str):
    category = await db.categories.find_one({"slug": category_slug})

    if not category:
        raise HTTPException(
            status_code=422,
            detail=f"Kategori '{category_slug}' tidak ditemukan.",
        )


# =====================================================
# PUBLIC PRODUCT ENDPOINTS
# =====================================================

@router.get("/products")
async def get_products(category: str | None = None):
    query = {}

    if category:
        query["category"] = category

    docs = await db.products.find(query).sort("name", 1).to_list(1000)

    return [clean_document(doc) for doc in docs]


@router.get("/products/{product_id}")
async def get_product(product_id: str):
    doc = await db.products.find_one({"id": product_id})

    if not doc:
        raise HTTPException(
            status_code=404,
            detail="Produk tidak ditemukan.",
        )

    return clean_document(doc)


# =====================================================
# ADMIN PRODUCT ENDPOINTS
# =====================================================

@router.post("/products", status_code=201)
async def create_product(
    body: dict[str, Any],
    _admin: dict = Depends(require_admin),
):
    required_fields = ["id", "name", "brand", "category", "price"]

    for field in required_fields:
        if field not in body or body[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"Field '{field}' wajib diisi.",
            )

    if not isinstance(body["price"], (int, float)) or body["price"] <= 0:
        raise HTTPException(
            status_code=422,
            detail="Harga produk harus lebih besar dari 0.",
        )

    await validate_category(body["category"])

    try:
        await db.products.insert_one(body)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=409,
            detail="ID produk sudah digunakan.",
        )

    return clean_document(body)


@router.put("/products/{product_id}")
async def update_product(
    product_id: str,
    body: dict[str, Any],
    _admin: dict = Depends(require_admin),
):
    if not body:
        raise HTTPException(
            status_code=422,
            detail="Tidak ada data yang diperbarui.",
        )

    if "id" in body and body["id"] != product_id:
        raise HTTPException(
            status_code=422,
            detail="ID produk tidak boleh diubah.",
        )

    if "category" in body:
        await validate_category(body["category"])

    if "price" in body:
        if (
            not isinstance(body["price"], (int, float))
            or body["price"] <= 0
        ):
            raise HTTPException(
                status_code=422,
                detail="Harga produk harus lebih besar dari 0.",
            )

    body.pop("id", None)

    result = await db.products.update_one(
        {"id": product_id},
        {"$set": body},
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Produk tidak ditemukan.",
        )

    doc = await db.products.find_one({"id": product_id})
    return clean_document(doc)


@router.delete("/products/{product_id}")
async def delete_product(
    product_id: str,
    _admin: dict = Depends(require_admin),
):
    result = await db.products.delete_one({"id": product_id})

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Produk tidak ditemukan.",
        )

    return {
        "message": "Produk berhasil dihapus.",
        "id": product_id,
    }


# =====================================================
# PUBLIC CATEGORY ENDPOINTS
# =====================================================

@router.get("/categories")
async def get_categories():
    docs = await db.categories.find().sort("label", 1).to_list(100)

    return [clean_document(doc) for doc in docs]


# =====================================================
# ADMIN CATEGORY ENDPOINTS
# =====================================================

@router.post("/categories", status_code=201)
async def create_category(
    body: dict[str, Any],
    _admin: dict = Depends(require_admin),
):
    required_fields = ["slug", "label", "tagline", "image"]

    for field in required_fields:
        if field not in body or not isinstance(body[field], str) or not body[field].strip():
            raise HTTPException(
                status_code=422,
                detail=f"Field '{field}' wajib diisi.",
            )

    try:
        await db.categories.insert_one(body)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=409,
            detail="Slug kategori sudah digunakan.",
        )

    return clean_document(body)


@router.put("/categories/{slug}")
async def update_category(
    slug: str,
    body: dict[str, Any],
    _admin: dict = Depends(require_admin),
):
    if not body:
        raise HTTPException(
            status_code=422,
            detail="Tidak ada data yang diperbarui.",
        )

    if "slug" in body and body["slug"] != slug:
        raise HTTPException(
            status_code=422,
            detail="Slug kategori tidak boleh diubah.",
        )

    body.pop("slug", None)

    result = await db.categories.update_one(
        {"slug": slug},
        {"$set": body},
    )

    if result.matched_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Kategori tidak ditemukan.",
        )

    doc = await db.categories.find_one({"slug": slug})
    return clean_document(doc)


@router.delete("/categories/{slug}")
async def delete_category(
    slug: str,
    _admin: dict = Depends(require_admin),
):
    product_count = await db.products.count_documents({
        "category": slug,
    })

    if product_count > 0:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Kategori masih digunakan oleh {product_count} produk. "
                "Pindahkan atau hapus produknya terlebih dahulu."
            ),
        )

    result = await db.categories.delete_one({"slug": slug})

    if result.deleted_count == 0:
        raise HTTPException(
            status_code=404,
            detail="Kategori tidak ditemukan.",
        )

    return {
        "message": "Kategori berhasil dihapus.",
        "slug": slug,
    }
