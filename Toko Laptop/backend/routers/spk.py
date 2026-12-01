"""Endpoint profil bobot AHP (4 profil kebutuhan) dan ranking.

Tahap 2A: PUT dilindungi — wajib login (401) dan wajib role admin (403).
GET tetap publik.
"""

from dataclasses import asdict
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from lib.ahp import check_consistency, priority_vector, validate_pairwise_matrix
from lib.auth import require_admin
from lib.db import db
from lib.spk_data import (
    CRITERIA_LABELS,
    CRITERIA_ORDER,
    LAPTOPS,
    NEEDS,
    PROFILE_KEYS,
    compute_ahp_recommendations,
    matrix_from_weights,
)

from models.spk import (
    ConsistencyOut,
    CriterionWeight,
    RankedLaptop,
    RankingResponse,
    RankingRequest,
    WeightProfile,
    WeightProfileUpdate,
)

router = APIRouter(prefix="/spk", tags=["spk"])

PROFILE_LABELS: dict[str, str] = {n["key"]: n["label"] for n in NEEDS}


def build_profile_doc(key: str, matrix: list[list[float]]) -> dict:
    """Susun dokumen profil — bobot & konsistensi SELALU dihitung dari matriks."""
    weights = priority_vector(matrix)
    consistency = check_consistency(matrix)
    return {
        "key": key,
        "label": PROFILE_LABELS[key],
        "criteria": CRITERIA_ORDER,
        "matrix": matrix,
        "weights": [
            {"key": c, "label": CRITERIA_LABELS[c], "weight": w} for c, w in zip(CRITERIA_ORDER, weights)
        ],
        "consistency": asdict(consistency),
        "updated_at": datetime.now(timezone.utc),
    }


def default_profile_doc(key: str) -> dict:
    preset = next(n for n in NEEDS if n["key"] == key)
    return build_profile_doc(key, matrix_from_weights(preset["weights"]))


def _to_model(doc: dict) -> WeightProfile:
    doc = {k: v for k, v in doc.items() if k != "_id"}
    updated = doc["updated_at"]
    if updated.tzinfo is None:  # motor mengembalikan datetime naive (UTC)
        doc["updated_at"] = updated.replace(tzinfo=timezone.utc)
    return WeightProfile(**doc)


async def _get_profile_doc(key: str) -> dict:
    if key not in PROFILE_KEYS:
        raise HTTPException(
            status_code=404,
            detail=f"Profil '{key}' tidak ditemukan. Pilihan: {', '.join(PROFILE_KEYS)}.",
        )
    doc = await db.spk_profiles.find_one({"key": key})
    # fallback ke preset bila data awal belum dijalankan
    return doc or default_profile_doc(key)


@router.get("/profiles", response_model=list[WeightProfile])
async def list_profiles():
    return [_to_model(await _get_profile_doc(k)) for k in PROFILE_KEYS]


@router.get("/profiles/{key}", response_model=WeightProfile)
async def get_profile(key: str):
    return _to_model(await _get_profile_doc(key))


@router.put("/profiles/{key}", response_model=WeightProfile)
async def update_profile(key: str, body: WeightProfileUpdate, _admin: dict = Depends(require_admin)):
    if key not in PROFILE_KEYS:
        raise HTTPException(status_code=404, detail=f"Profil '{key}' tidak ditemukan.")
    error = validate_pairwise_matrix(body.matrix, len(CRITERIA_ORDER))
    if error:
        raise HTTPException(status_code=422, detail=error)
    consistency = check_consistency(body.matrix)
    if not consistency.consistent:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Penilaian tidak konsisten: CR = {consistency.cr:.3f} (> 0,1). "
                "Perbaiki perbandingan kriteria. Bobot lama tetap berlaku."
            ),
        )
    doc = build_profile_doc(key, body.matrix)
    await db.spk_profiles.update_one({"key": key}, {"$set": doc}, upsert=True)
    return _to_model(doc)



@router.get("/profiles/{key}/ranking", response_model=RankingResponse)
async def ranking(key: str):
    doc = await _get_profile_doc(key)

    # Ambil laptop terbaru dari MongoDB
    laptops = await db.laptops.find().sort("name", 1).to_list(1000)

    if not laptops:
        raise HTTPException(
            status_code=404,
            detail="Belum ada data laptop untuk direkomendasikan."
        )

    # Hitung ranking menggunakan mesin AHP yang sudah ada
    comp = compute_ahp_recommendations(laptops, doc["matrix"])

    return RankingResponse(
        profile=key,
        label=doc["label"],
        weights=[CriterionWeight(**w) for w in doc["weights"]],
        consistency=ConsistencyOut(**asdict(comp["consistency"])),
        results=[
            RankedLaptop(
                rank=r["rank"],
                id=r["product"]["id"],
                name=r["product"]["name"],
                brand=r["product"]["brand"],
                price=r["product"]["price"],
                score=r["score"],
                spk=r["product"]["spk"],
            )
            for r in comp["results"]
        ],
    )

    doc = await _get_profile_doc(key)
    comp = compute_ahp_recommendations(LAPTOPS, doc["matrix"])
    return RankingResponse(
        profile=key,
        label=doc["label"],
        weights=[CriterionWeight(**w) for w in doc["weights"]],
        consistency=ConsistencyOut(**asdict(comp["consistency"])),
        results=[
            RankedLaptop(
                rank=r["rank"],
                id=r["product"]["id"],
                name=r["product"]["name"],
                brand=r["product"]["brand"],
                price=r["product"]["price"],
                score=r["score"],
            )
            for r in comp["results"]
        ],
    )


@router.post("/profiles/{key}/ranking", response_model=RankingResponse)
async def calculate_user_ranking(key: str, body: RankingRequest):
    # Pastikan profil kebutuhan valid
    profile = await _get_profile_doc(key)

    # Validasi bentuk dan nilai matriks Saaty
    error = validate_pairwise_matrix(
        body.matrix,
        len(CRITERIA_ORDER)
    )

    if error:
        raise HTTPException(status_code=422, detail=error)

    # CR > 0.1 tetap diperbolehkan untuk pilihan pengguna.
    # Hasil tetap ditampilkan dengan peringatan konsistensi.
    laptops = await db.laptops.find().sort("name", 1).to_list(1000)

    if not laptops:
        raise HTTPException(
            status_code=404,
            detail="Belum ada data laptop untuk direkomendasikan."
        )

    # Hitung ranking menggunakan matriks pilihan pengguna
    comp = compute_ahp_recommendations(laptops, body.matrix)

    weights = [
        CriterionWeight(
            key=criterion,
            label=CRITERIA_LABELS[criterion],
            weight=weight,
        )
        for criterion, weight in zip(CRITERIA_ORDER, comp["weights"])
    ]

    return RankingResponse(
        profile=key,
        label=profile["label"],
        weights=weights,
        consistency=ConsistencyOut(**asdict(comp["consistency"])),
        results=[
            RankedLaptop(
                rank=result["rank"],
                id=result["product"]["id"],
                name=result["product"]["name"],
                brand=result["product"]["brand"],
                price=result["product"]["price"],
                score=result["score"],
                spk=result["product"]["spk"],
            )
            for result in comp["results"]
        ],
    )
