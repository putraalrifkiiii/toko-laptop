import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BriefcaseBusiness,
  Check,
  Code,
  Gamepad2,
  Laptop,
  Loader2,
  Palette,
  RefreshCw,
  ShoppingCart,
  Trophy,
  AlertTriangle,
  Scale,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import FadeIn from "@/components/FadeIn";

import { useCart } from "@/context/CartContext";
import { useSpk, type SpkPick } from "@/context/SpkContext";

import { apiGet, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/config";
import { cn } from "@/lib/utils";
import { LAPTOPS, type Product, type SpkSpec } from "@/data/products";
import type { NeedKey } from "@/lib/spk";
import { toast } from "sonner";

// =====================================================
// TYPES
// =====================================================

interface ApiWeight {
  key: string;
  label: string;
  weight: number;
}

interface ApiConsistency {
  n: number;
  lambda_max: number;
  ci: number;
  ri: number;
  cr: number;
  consistent: boolean;
  ri_unavailable?: boolean;
}

interface ApiRankedLaptop {
  rank: number;
  id: string;
  name: string;
  brand: string;
  price: number;
  score: number;
  spk: SpkSpec;
}

interface RankingResponse {
  profile: string;
  label: string;
  weights: ApiWeight[];
  consistency: ApiConsistency;
  results: ApiRankedLaptop[];
}

interface RecommendationProduct {
  id: string;
  name: string;
  brand: string;
  price: number;
  image: string;
  tags: string[];
  staticProduct?: Product;
}

interface RecommendationItem {
  product: RecommendationProduct;
  rank: number;
  score: number;
}

// =====================================================
// PROFILE OPTIONS
// =====================================================

const NEED_OPTIONS: {
  key: NeedKey;
  label: string;
  description: string;
  icon: typeof Gamepad2;
}[] = [
  {
    key: "gaming",
    label: "Gaming",
    description: "Laptop untuk bermain game dan kebutuhan performa tinggi.",
    icon: Gamepad2,
  },
  {
    key: "desain",
    label: "Desain",
    description: "Laptop untuk desain grafis, editing, dan pekerjaan kreatif.",
    icon: Palette,
  },
  {
    key: "programming",
    label: "Programming",
    description:
      "Laptop untuk coding, pengembangan aplikasi, dan multitasking.",
    icon: Code,
  },
  {
    key: "produktivitas",
    label: "Produktivitas",
    description: "Laptop untuk kuliah, pekerjaan kantor, dan aktivitas harian.",
    icon: BriefcaseBusiness,
  },
];

// =====================================================
// HELPERS
// =====================================================

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (
      typeof error.body === "object" &&
      error.body !== null &&
      "detail" in error.body
    ) {
      const detail = (error.body as { detail?: unknown }).detail;

      if (typeof detail === "string") {
        return detail;
      }
    }

    return `Terjadi kesalahan pada server (${error.status}).`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Terjadi kesalahan. Silakan coba kembali.";
}

function mapRankingResults(results: ApiRankedLaptop[]): RecommendationItem[] {
  const fallbackImage = LAPTOPS[0]?.image ?? "";

  return results.map((item) => {
    const existingProduct = LAPTOPS.find((product) => product.id === item.id);

    const product: RecommendationProduct = existingProduct
      ? {
          id: existingProduct.id,
          name: existingProduct.name,
          brand: existingProduct.brand,
          price: existingProduct.price,
          image: existingProduct.image,
          tags: existingProduct.tags.slice(0, 4),
          staticProduct: existingProduct,
        }
      : {
          id: item.id,
          name: item.name,
          brand: item.brand,
          price: item.price,
          image: fallbackImage,
          tags: [
            `${item.spk.cpu} CPU`,
            `${item.spk.gpu} GPU`,
            `RAM ${item.spk.ramGb}GB`,
            `SSD ${item.spk.storageGb}GB`,
          ],
        };

    return {
      product,
      rank: item.rank,
      score: item.score,
    };
  });
}

// =====================================================
// SUB COMPONENTS
// =====================================================

function ScoreRing({ score }: { score: number }) {
  return (
    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
      <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
        <circle
          cx="32"
          cy="32"
          r="27"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          className="text-muted"
        />

        <circle
          cx="32"
          cy="32"
          r="27"
          fill="none"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${(Math.min(score, 100) / 100) * 169.65} 169.65`}
          className="text-primary"
        />
      </svg>

      <span className="absolute text-sm font-bold">{score.toFixed(0)}</span>
    </div>
  );
}

function ProfileCard({
  profile,
  selected,
  onClick,
}: {
  profile: (typeof NEED_OPTIONS)[number];
  selected: boolean;
  onClick: () => void;
}) {
  const Icon = profile.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex h-full flex-col rounded-xl border p-5 text-left transition-all",
        "hover:border-primary hover:bg-primary/5",
        selected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : "border-border bg-card",
      )}
    >
      {selected && (
        <span className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check size={14} />
        </span>
      )}

      <div
        className={cn(
          "mb-4 flex h-11 w-11 items-center justify-center rounded-lg",
          selected
            ? "bg-primary text-primary-foreground"
            : "bg-muted text-muted-foreground",
        )}
      >
        <Icon size={22} />
      </div>

      <h3 className="mb-2 font-semibold">{profile.label}</h3>

      <p className="text-sm leading-relaxed text-muted-foreground">
        {profile.description}
      </p>
    </button>
  );
}

function ProductActions({ product }: { product: RecommendationProduct }) {
  const { add } = useCart();

  if (!product.staticProduct) {
    return (
      <div className="rounded-lg bg-muted px-3 py-2 text-center text-xs text-muted-foreground">
        Produk belum tersedia di katalog keranjang.
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        className="flex-1"
        onClick={() => {
          add(product.id, 1);
          toast.success("Laptop ditambahkan ke keranjang.");
        }}
      >
        <ShoppingCart size={16} className="mr-2" />
        Keranjang
      </Button>

      <Link
        to={`/produk/${product.id}`}
        className={buttonVariants({ variant: "outline" })}
      >
        Detail
      </Link>
    </div>
  );
}

function RecommendationCard({ item }: { item: RecommendationItem }) {
  const { product, rank, score } = item;

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="flex items-start gap-3 sm:w-24 sm:flex-col">
            <div
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold",
                rank === 1
                  ? "bg-yellow-500/15 text-yellow-600"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {rank === 1 ? <Trophy size={18} /> : `#${rank}`}
            </div>

            <div className="hidden sm:block">
              <ScoreRing score={score} />
            </div>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex h-28 w-full shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted sm:h-28 sm:w-36">
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.name}
                    className="h-full w-full object-contain p-2"
                  />
                ) : (
                  <Laptop size={40} className="text-muted-foreground" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {product.brand}
                </p>

                <h3 className="font-semibold leading-snug">{product.name}</h3>

                <p className="mt-2 text-lg font-bold text-primary">
                  {formatRupiah(product.price)}
                </p>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {product.tags.map((tag, index) => (
                    <span
                      key={`${tag}-${index}`}
                      className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 sm:hidden">
                <ScoreRing score={score} />
                <div>
                  <p className="text-xs text-muted-foreground">Skor AHP</p>
                  <p className="font-semibold">{score.toFixed(2)}</p>
                </div>
              </div>
            </div>

            <ProductActions product={product} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// =====================================================
// MAIN PAGE
// =====================================================

export default function Recommendation() {
  const { need: storedNeed, save, clear: clearStored } = useSpk();

  const [selectedNeed, setSelectedNeed] = useState<NeedKey | null>(storedNeed);

  const [ranking, setRanking] = useState<RankingResponse | null>(null);
  const [results, setResults] = useState<RecommendationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectProfile = (key: NeedKey) => {
    setSelectedNeed(key);
    setRanking(null);
    setResults([]);
    setError(null);
    clearStored();
  };

  const getRecommendations = async () => {
    if (!selectedNeed || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await apiGet<RankingResponse>(
        `/spk/profiles/${selectedNeed}/ranking`,
      );

      const mappedResults = mapRankingResults(response.results);

      setRanking(response);
      setResults(mappedResults);

      const picks: SpkPick[] = mappedResults.slice(0, 5).map((item) => ({
        id: item.product.id,
        rank: item.rank,
        score: item.score,
      }));

      save(selectedNeed, picks);

      toast.success("Rekomendasi laptop berhasil dihitung.");
    } catch (err) {
      const message = getErrorMessage(err);

      setError(message);
      toast.error("Gagal mendapatkan rekomendasi", {
        description: message,
      });
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setSelectedNeed(null);
    setRanking(null);
    setResults([]);
    setError(null);
    clearStored();
  };

  const selectedProfile = NEED_OPTIONS.find(
    (item) => item.key === selectedNeed,
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-6xl px-4 py-8 sm:py-32">
        <FadeIn>
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Laptop size={28} />
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Rekomendasi Laptop
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Temukan laptop yang sesuai dengan kebutuhanmu. Sistem akan
              memberikan rekomendasi menggunakan metode Analytical Hierarchy
              Process (AHP).
            </p>
          </div>
        </FadeIn>

        {/* STEP 1: SELECT PROFILE */}
        <FadeIn delay={0.1}>
          <Card>
            <CardContent className="p-5 sm:p-7">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  1
                </div>

                <div>
                  <h2 className="font-semibold">Pilih kebutuhan laptop</h2>
                  <p className="text-sm text-muted-foreground">
                    Pilih profil yang paling sesuai dengan kebutuhanmu.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {NEED_OPTIONS.map((profile) => (
                  <ProfileCard
                    key={profile.key}
                    profile={profile}
                    selected={selectedNeed === profile.key}
                    onClick={() => selectProfile(profile.key)}
                  />
                ))}
              </div>

              <div className="mt-6 rounded-lg border border-dashed p-4">
                <div className="flex items-start gap-3">
                  <Scale size={20} className="mt-0.5 shrink-0 text-primary" />

                  <div>
                    <p className="text-sm font-medium">
                      Perhitungan menggunakan metode AHP
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Bobot setiap kriteria telah ditentukan oleh administrator.
                      Kamu tidak perlu mengatur perbandingan atau bobot
                      kriteria.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Button
                  className="w-full sm:w-auto"
                  onClick={getRecommendations}
                  disabled={!selectedNeed || loading}
                >
                  {loading ? (
                    <>
                      <Loader2 size={16} className="mr-2 animate-spin" />
                      Menghitung rekomendasi...
                    </>
                  ) : (
                    <>
                      <Laptop size={16} className="mr-2" />
                      Lihat Rekomendasi
                    </>
                  )}
                </Button>

                {(ranking || selectedNeed) && (
                  <Button
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={reset}
                    disabled={loading}
                  >
                    <RefreshCw size={16} className="mr-2" />
                    Reset
                  </Button>
                )}
              </div>

              {error && (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </FadeIn>

        {/* STEP 2: RESULTS */}
        {ranking && results.length > 0 && (
          <FadeIn delay={0.15}>
            <div className="mt-8" id="recommendation-results">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
                    <Check size={16} />
                    Rekomendasi berhasil dihitung
                  </div>

                  <h2 className="text-xl font-bold sm:text-2xl">
                    Hasil Rekomendasi Laptop
                  </h2>

                  <p className="mt-1 text-sm text-muted-foreground">
                    Profil kebutuhan:{" "}
                    <span className="font-semibold text-foreground">
                      {ranking.label || selectedProfile?.label}
                    </span>
                  </p>
                </div>

                <p className="text-sm text-muted-foreground">
                  {results.length} laptop ditemukan
                </p>
              </div>

              {/* CONSISTENCY */}
              <Card className="mb-5">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <Scale size={18} className="text-primary" />
                        <h3 className="font-semibold">
                          Informasi perhitungan AHP
                        </h3>
                      </div>

                      <p className="mt-1 text-xs text-muted-foreground">
                        Bobot kriteria dan konsistensi matriks yang dikelola
                        oleh administrator.
                      </p>
                    </div>

                    <span
                      className={cn(
                        "inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
                        ranking.consistency.consistent
                          ? "bg-green-500/10 text-green-600"
                          : "bg-yellow-500/10 text-yellow-600",
                      )}
                    >
                      {ranking.consistency.consistent ? (
                        <Check size={14} />
                      ) : (
                        <AlertTriangle size={14} />
                      )}

                      {ranking.consistency.consistent
                        ? "Konsisten"
                        : "Tidak konsisten"}
                    </span>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg bg-muted/60 p-3">
                      <p className="text-xs text-muted-foreground">
                        Lambda Max
                      </p>
                      <p className="mt-1 font-semibold">
                        {ranking.consistency.lambda_max.toFixed(4)}
                      </p>
                    </div>

                    <div className="rounded-lg bg-muted/60 p-3">
                      <p className="text-xs text-muted-foreground">
                        Consistency Index
                      </p>
                      <p className="mt-1 font-semibold">
                        {ranking.consistency.ci.toFixed(4)}
                      </p>
                    </div>

                    <div className="rounded-lg bg-muted/60 p-3">
                      <p className="text-xs text-muted-foreground">
                        Random Index
                      </p>
                      <p className="mt-1 font-semibold">
                        {ranking.consistency.ri.toFixed(4)}
                      </p>
                    </div>

                    <div className="rounded-lg bg-muted/60 p-3">
                      <p className="text-xs text-muted-foreground">
                        Consistency Ratio
                      </p>
                      <p className="mt-1 font-semibold">
                        {ranking.consistency.cr.toFixed(4)}
                      </p>
                    </div>
                  </div>

                  {/* READ ONLY WEIGHTS */}
                  <div className="mt-5">
                    <h4 className="mb-3 text-sm font-semibold">
                      Bobot kriteria
                    </h4>

                    <div className="space-y-3">
                      {ranking.weights.map((weight) => (
                        <div key={weight.key}>
                          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                            <span className="text-muted-foreground">
                              {weight.label}
                            </span>
                            <span className="font-semibold">
                              {(weight.weight * 100).toFixed(2)}%
                            </span>
                          </div>

                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{
                                width: `${weight.weight * 100}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* RANKING LIST */}
              <div className="mb-4 flex items-center gap-2">
                <Trophy size={20} className="text-primary" />
                <h3 className="font-semibold">Peringkat laptop terbaik</h3>
              </div>

              <div className="space-y-4">
                {results.map((item) => (
                  <RecommendationCard key={item.product.id} item={item} />
                ))}
              </div>

              <div className="mt-6 rounded-lg border border-dashed p-4 text-center">
                <p className="text-sm text-muted-foreground">
                  Rekomendasi dihitung berdasarkan data laptop dan bobot AHP
                  yang tersimpan di database.
                </p>
              </div>
            </div>
          </FadeIn>
        )}

        {/* EMPTY RESULT */}
        {ranking && results.length === 0 && (
          <div className="mt-8 rounded-xl border border-dashed p-8 text-center">
            <Laptop size={36} className="mx-auto mb-3 text-muted-foreground" />
            <h3 className="font-semibold">Belum ada data laptop</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Belum tersedia laptop untuk profil kebutuhan ini.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
