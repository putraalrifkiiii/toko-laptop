
from pydantic import BaseModel, Field, ConfigDict


class LaptopSPK(BaseModel):
    cpu: float = Field(..., gt=0, le=100)
    gpu: float = Field(..., gt=0, le=100)
    ramGb: float = Field(..., gt=0)
    storageGb: float = Field(..., gt=0)


class LaptopCreate(BaseModel):
    id: str = Field(..., min_length=2, max_length=100)
    name: str = Field(..., min_length=2, max_length=150)
    brand: str = Field(..., min_length=1, max_length=80)
    price: int = Field(..., gt=0)
    spk: LaptopSPK

    model_config = ConfigDict(str_strip_whitespace=True)


class LaptopUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    brand: str | None = Field(default=None, min_length=1, max_length=80)
    price: int | None = Field(default=None, gt=0)
    spk: LaptopSPK | None = None

    model_config = ConfigDict(str_strip_whitespace=True)


class LaptopOut(LaptopCreate):
    pass
