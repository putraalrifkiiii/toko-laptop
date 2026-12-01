"""AHP — Analytical Hierarchy Process (Thomas L. Saaty).

Adaptasi Python dari `frontend/src/lib/ahp.ts` (acuan final dari user):
  1. Bobot prioritas: normalisasi kolom -> rata-rata baris (jumlah bobot = 1).
  2. Uji konsistensi: lambda max -> CI -> CR dengan Random Index standar.
  3. Prioritas alternatif per kriteria dari matriks rasio antar alternatif.
Tanpa dependency tambahan (hanya Python standar).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

AhpMatrix = list[list[float]]

# Random Index (RI) standar Saaty berdasarkan ukuran matriks n
RANDOM_INDEX: dict[int, float] = {
    1: 0.0,
    2: 0.0,
    3: 0.58,
    4: 0.90,
    5: 1.12,
    6: 1.24,
    7: 1.32,
    8: 1.41,
    9: 1.45,
    10: 1.49,
}

# Nilai skala Saaty yang sah: 1..9 dan kebalikannya 1/2..1/9
SAATY_VALUES: list[float] = [float(v) for v in range(1, 10)] + [1.0 / v for v in range(2, 10)]


def normalize_columns(matrix: AhpMatrix) -> AhpMatrix:
    """Normalisasi kolom: setiap sel dibagi jumlah kolomnya."""
    n = len(matrix)
    col_sum = [sum(row[j] for row in matrix) for j in range(n)]
    return [[(v / col_sum[j]) if col_sum[j] > 0 else 0.0 for j, v in enumerate(row)] for row in matrix]


def priority_vector(matrix: AhpMatrix) -> list[float]:
    """Bobot prioritas = rata-rata baris matriks ternormalisasi (jumlah = 1)."""
    n = len(matrix)
    if n == 0:
        return []
    normalized = normalize_columns(matrix)
    return [sum(row) / n for row in normalized]


def lambda_max(matrix: AhpMatrix, weights: list[float]) -> float:
    """lambda max = rata-rata dari (A . w)_i / w_i."""
    n = len(matrix)
    total = 0.0
    for i in range(n):
        aw = sum(v * weights[j] for j, v in enumerate(matrix[i]))
        total += (aw / weights[i]) if weights[i] > 0 else 0.0
    return total / n


@dataclass
class AhpConsistency:
    n: int
    lambda_max: float
    ci: float
    ri: float
    cr: float
    consistent: bool  # True jika CR <= 0,1 (matriks n < 3 selalu konsisten)
    ri_unavailable: bool  # True bila n > 10 sehingga RI standar tidak tersedia


def check_consistency(matrix: AhpMatrix) -> AhpConsistency:
    """CI = (lambda max - n) / (n - 1), CR = CI / RI."""
    n = len(matrix)
    if n < 3:
        return AhpConsistency(n, float(n), 0.0, 0.0, 0.0, True, False)
    weights = priority_vector(matrix)
    lm = lambda_max(matrix, weights)
    ci = (lm - n) / (n - 1)
    ri = RANDOM_INDEX.get(n)
    if ri is None:
        return AhpConsistency(n, lm, ci, 0.0, 0.0, ci <= 0.1, True)
    cr = ci / ri
    return AhpConsistency(n, lm, ci, ri, cr, cr <= 0.1, False)


def ratio_matrix(values: list[float], higher_is_better: bool) -> AhpMatrix:
    """Matriks perbandingan antar ALTERNATIF untuk satu kriteria.

    a_ij = v_i / v_j (benefit) atau v_j / v_i (cost). Reciprocal & konsisten sempurna.
    """
    safe = [v if v > 0 else 1e-9 for v in values]
    return [
        [1.0 if i == j else ((vi / vj) if higher_is_better else (vj / vi)) for j, vj in enumerate(safe)]
        for i, vi in enumerate(safe)
    ]


def alternative_priorities(values: list[float], higher_is_better: bool) -> list[float]:
    """Prioritas alternatif untuk satu kriteria (hasil AHP, jumlah = 1)."""
    return priority_vector(ratio_matrix(values, higher_is_better))


def is_saaty_value(value: float, tol: float = 1e-3) -> bool:
    """True bila nilai termasuk skala Saaty (toleransi kecil untuk pembulatan desimal)."""
    return any(math.isclose(value, s, rel_tol=tol, abs_tol=tol) for s in SAATY_VALUES)


def validate_pairwise_matrix(matrix: AhpMatrix, n: int, tol: float = 1e-3) -> str | None:
    """Kembalikan pesan kesalahan (Bahasa Indonesia) atau None jika matriks sah."""
    if len(matrix) != n or any(len(row) != n for row in matrix):
        return f"Matriks harus berukuran {n}x{n}."
    for i in range(n):
        if not math.isclose(matrix[i][i], 1.0, abs_tol=tol):
            return f"Diagonal matriks harus bernilai 1 (baris {i + 1})."
    for i in range(n):
        for j in range(n):
            v = matrix[i][j]
            if not math.isfinite(v) or v <= 0:
                return f"Nilai sel [{i + 1},{j + 1}] harus bilangan positif."
            if i != j and not is_saaty_value(v, tol):
                return f"Nilai sel [{i + 1},{j + 1}] = {v:g} tidak termasuk skala Saaty (1/9 sampai 9)."
            if i < j and not math.isclose(matrix[j][i] * v, 1.0, abs_tol=tol * 10):
                return (
                    f"Matriks tidak reciprocal: sel [{j + 1},{i + 1}] harus 1/{v:g} "
                    f"(kebalikan sel [{i + 1},{j + 1}])."
                )
    return None
