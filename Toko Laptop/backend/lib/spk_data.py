"""Data & mesin ranking SPK (AHP) — adaptasi dari `frontend/src/lib/spk.ts`.

Berisi 4 preset profil kebutuhan, urutan kriteria, ramScore/storageScore,
matrixFromWeights (nilai awal profil), dan computeAhpRecommendations.
Data 10 laptop disalin dari `frontend/src/data/products.ts` (tanpa produk baru).
"""

from __future__ import annotations

from lib.ahp import AhpMatrix, alternative_priorities, check_consistency, priority_vector

# Urutan kriteria — indeks matriks AHP mengikuti urutan ini
CRITERIA_ORDER: list[str] = ["harga", "processor", "ram", "storage", "gpu"]

CRITERIA_LABELS: dict[str, str] = {
    "harga": "Harga",
    "processor": "Processor",
    "ram": "RAM",
    "storage": "Storage",
    "gpu": "GPU",
}

# Harga = cost, sisanya benefit
COST_CRITERIA: set[str] = {"harga"}

# Preset bobot awal (0-10) per profil — sama dengan NEEDS di spk.ts
NEEDS: list[dict] = [
    {"key": "gaming", "label": "Gaming",
     "weights": {"harga": 3, "processor": 8, "ram": 6, "storage": 4, "gpu": 10}},
    {"key": "desain", "label": "Desain",
     "weights": {"harga": 3, "processor": 7, "ram": 9, "storage": 6, "gpu": 8}},
    {"key": "programming", "label": "Programming",
     "weights": {"harga": 5, "processor": 8, "ram": 8, "storage": 7, "gpu": 3}},
    {"key": "produktivitas", "label": "Produktivitas",
     "weights": {"harga": 9, "processor": 5, "ram": 5, "storage": 6, "gpu": 2}},
]

PROFILE_KEYS: list[str] = [n["key"] for n in NEEDS]

# 10 laptop dengan data SPK — disalin dari frontend/src/data/products.ts
LAPTOPS: list[dict] = [
    {"id": "asus-rog-strix-g16", "name": "ASUS ROG Strix G16 G614", "brand": "ASUS", "price": 28999000,
     "spk": {"cpu": 96, "gpu": 86, "ramGb": 32, "storageGb": 1024}},
    {"id": "lenovo-legion-pro-5", "name": "Lenovo Legion Pro 5 16", "brand": "Lenovo", "price": 21499000,
     "spk": {"cpu": 88, "gpu": 78, "ramGb": 16, "storageGb": 512}},
    {"id": "acer-predator-helios-neo-16", "name": "Acer Predator Helios Neo 16", "brand": "Acer", "price": 19999000,
     "spk": {"cpu": 84, "gpu": 78, "ramGb": 16, "storageGb": 1024}},
    {"id": "asus-proart-studiobook-16", "name": "ASUS ProArt Studiobook 16 OLED", "brand": "ASUS", "price": 32999000,
     "spk": {"cpu": 92, "gpu": 78, "ramGb": 32, "storageGb": 1024}},
    {"id": "asus-tuf-gaming-a15", "name": "ASUS TUF Gaming A15", "brand": "ASUS", "price": 15499000,
     "spk": {"cpu": 76, "gpu": 68, "ramGb": 16, "storageGb": 512}},
    {"id": "msi-katana-15", "name": "MSI Katana 15 B13V", "brand": "MSI", "price": 14999000,
     "spk": {"cpu": 80, "gpu": 68, "ramGb": 16, "storageGb": 512}},
    {"id": "hp-victus-16", "name": "HP Victus 16", "brand": "HP", "price": 13499000,
     "spk": {"cpu": 70, "gpu": 68, "ramGb": 16, "storageGb": 512}},
    {"id": "lenovo-loq-15", "name": "Lenovo LOQ 15", "brand": "Lenovo", "price": 11999000,
     "spk": {"cpu": 60, "gpu": 52, "ramGb": 16, "storageGb": 512}},
    {"id": "acer-nitro-v-15", "name": "Acer Nitro V 15", "brand": "Acer", "price": 10499000,
     "spk": {"cpu": 64, "gpu": 52, "ramGb": 8, "storageGb": 512}},
    {"id": "lenovo-ideapad-slim-5", "name": "Lenovo IdeaPad Slim 5", "brand": "Lenovo", "price": 8999000,
     "spk": {"cpu": 55, "gpu": 25, "ramGb": 16, "storageGb": 512}},
]


def ram_score(gb: float) -> int:
    if gb >= 64:
        return 100
    if gb >= 32:
        return 92
    if gb >= 24:
        return 85
    if gb >= 16:
        return 75
    if gb >= 12:
        return 60
    return 50


def storage_score(gb: float) -> int:
    if gb >= 2048:
        return 100
    if gb >= 1024:
        return 80
    if gb >= 512:
        return 60
    return 45



def matrix_from_weights(weights: dict[str, float]) -> AhpMatrix:
    """Membentuk matriks perbandingan menggunakan skala Saaty dan nilai resiprokal."""
    vals = [float(weights[k]) for k in CRITERIA_ORDER]
    n = len(vals)

    matrix = [[1.0 for _ in range(n)] for _ in range(n)]

    for i in range(n):
        for j in range(i + 1, n):
            ratio = vals[i] / vals[j]

            # Gunakan rasio terbesar agar pemilihan skala Saaty benar.
            comparison = ratio if ratio >= 1 else 1 / ratio

            saaty_scale = min(
                range(1, 10),
                key=lambda value: abs(value - comparison)
            )

            value = (
                float(saaty_scale)
                if ratio >= 1
                else 1.0 / float(saaty_scale)
            )

            matrix[i][j] = value
            matrix[j][i] = 1.0 / value

    return matrix


def _criteria_values(laptop: dict) -> dict[str, float]:
    s = laptop["spk"]
    return {
        "harga": laptop["price"],
        "processor": s["cpu"],
        "ram": ram_score(s["ramGb"]),
        "storage": storage_score(s["storageGb"]),
        "gpu": s["gpu"],
    }


def compute_ahp_recommendations(laptops: list[dict], matrix: AhpMatrix) -> dict:
    """Ranking alternatif dengan AHP penuh (sama dengan computeAhpRecommendations di spk.ts)."""
    candidates = [p for p in laptops if p.get("spk")]
    weights = priority_vector(matrix)
    consistency = check_consistency(matrix)
    if not candidates:
        return {"results": [], "weights": weights, "consistency": consistency}

    # prioritas alternatif per kriteria (distributive)
    distributive = [
        alternative_priorities(
            [_criteria_values(p)[criterion] for p in candidates],
            criterion not in COST_CRITERIA,
        )
        for criterion in CRITERIA_ORDER
    ]
    # sintesis ideal: dinormalisasi terhadap alternatif terbaik per kriteria
    ideal = [max(max(vec), 1e-12) for vec in distributive]
    priorities = [[v / ideal[k] for v in vec] for k, vec in enumerate(distributive)]

    scored = []
    for idx, product in enumerate(candidates):
        total = sum(weights[k] * priorities[k][idx] for k in range(len(CRITERIA_ORDER)))
        # Math.round JS: pembulatan setengah ke atas (bukan banker's rounding Python)
        scored.append({"product": product, "score": int(total * 100 + 0.5)})

    # skor tertinggi dulu; seri -> harga termurah
    scored.sort(key=lambda r: (-r["score"], r["product"]["price"]))
    for rank, row in enumerate(scored, start=1):
        row["rank"] = rank
    return {"results": scored, "weights": weights, "consistency": consistency}
