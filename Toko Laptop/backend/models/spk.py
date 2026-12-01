
"""Model Pydantic untuk profil bobot AHP dan hasil ranking."""

from datetime import datetime

from pydantic import BaseModel, Field
from models.laptop import LaptopSPK


class ConsistencyOut(BaseModel):
    n: int
    lambda_max: float
    ci: float
    ri: float
    cr: float
    consistent: bool
    ri_unavailable: bool


class CriterionWeight(BaseModel):
    key: str
    label: str
    weight: float


class WeightProfile(BaseModel):
    key: str
    label: str
    criteria: list[str]
    matrix: list[list[float]]
    weights: list[CriterionWeight]
    consistency: ConsistencyOut
    updated_at: datetime


class WeightProfileUpdate(BaseModel):
    """Hanya matriks yang diterima; bobot dan konsistensi dihitung ulang server."""

    matrix: list[list[float]] = Field(
        ...,
        description="Matriks perbandingan berpasangan 5x5 (skala Saaty)"
    )


class RankedLaptop(BaseModel):
    rank: int
    id: str
    name: str
    brand: str
    price: int
    score: int
    spk: LaptopSPK


class RankingResponse(BaseModel):
    profile: str
    label: str
    weights: list[CriterionWeight]
    consistency: ConsistencyOut
    results: list[RankedLaptop]


class RankingRequest(BaseModel):
    """Matriks AHP pilihan pengguna untuk menghitung rekomendasi."""

    matrix: list[list[float]] = Field(
        ...,
        description="Matriks perbandingan berpasangan 5x5 skala Saaty"
    )
