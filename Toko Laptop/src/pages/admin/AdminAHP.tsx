import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, RefreshCw, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { apiGet, apiRequest } from "@/lib/api";

interface ConsistencyOut {
  n: number;
  lambda_max: number;
  ci: number;
  ri: number;
  cr: number;
  consistent: boolean;
  ri_unavailable: boolean;
}

interface CriterionWeight {
  key: string;
  label: string;
  weight: number;
}

interface WeightProfile {
  key: string;
  label: string;
  criteria: string[];
  matrix: number[][];
  weights: CriterionWeight[];
  consistency: ConsistencyOut;
  updated_at: string;
}

const PROFILE_KEYS = ["gaming", "desain", "programming", "produktivitas"];

const fmt = (value: number, digits = 3) =>
  value.toFixed(digits).replace(".", ",");

const reciprocal = (value: number) => 1 / value;

export default function AdminAHP() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedProfile, setSelectedProfile] = useState(
    searchParams.get("profile") || "gaming",
  );

  const [matrix, setMatrix] = useState<number[][]>([]);
  const [message, setMessage] = useState("");

  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["spk", "profile", selectedProfile],
    queryFn: () => apiGet<WeightProfile>(`/spk/profiles/${selectedProfile}`),
  });

  useEffect(() => {
    if (profileQuery.data) {
      setMatrix(profileQuery.data.matrix.map((row) => [...row]));
      setMessage("");
    }
  }, [profileQuery.data]);

  const mutation = useMutation({
    mutationFn: async () => {
      return apiRequest<WeightProfile>(`/spk/profiles/${selectedProfile}`, {
        method: "PUT",
        body: JSON.stringify({ matrix }),
      });
    },

    onSuccess: async (data) => {
      setMatrix(data.matrix.map((row) => [...row]));
      setMessage("Matriks dan bobot final berhasil disimpan.");

      await queryClient.invalidateQueries({
        queryKey: ["spk", "profiles"],
      });

      await queryClient.invalidateQueries({
        queryKey: ["spk", "profile", selectedProfile],
      });
    },

    onError: (error: unknown) => {
      const err = error as {
        body?: { detail?: string };
      };

      setMessage(
        err.body?.detail || "Gagal menyimpan matriks. Periksa koneksi server.",
      );
    },
  });

  function updateComparison(row: number, column: number, value: number) {
    if (row === column || !Number.isFinite(value) || value <= 0) {
      return;
    }

    setMatrix((current) => {
      const updated = current.map((line) => [...line]);

      updated[row][column] = value;
      updated[column][row] = reciprocal(value);

      return updated;
    });

    setMessage("");
  }

  function resetMatrix() {
    if (profileQuery.data) {
      setMatrix(profileQuery.data.matrix.map((row) => [...row]));

      setMessage("Perubahan dikembalikan ke data tersimpan.");
    }
  }

  function changeProfile(value: string) {
    setSelectedProfile(value);
    setSearchParams({ profile: value });
    setMessage("");
  }

  const hasChanges =
    profileQuery.data &&
    JSON.stringify(matrix) !== JSON.stringify(profileQuery.data.matrix);

  const finalWeights = profileQuery.data?.weights ?? [];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/60">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
          <Link
            to="/admin"
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Dashboard
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-brand">
          {"// "}Analytical Hierarchy Process
        </p>

        <h1 className="mt-3 text-3xl font-bold uppercase tracking-tight">
          Pengaturan AHP
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          Atur perbandingan berpasangan untuk menentukan prioritas kriteria.
          Bobot final dihitung oleh backend.
        </p>

        <section className="mt-8 rounded-lg border border-border bg-card p-5">
          <label className="mb-2 block text-sm font-semibold">
            Profil Kebutuhan
          </label>

          <select
            value={selectedProfile}
            onChange={(event) => changeProfile(event.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          >
            {PROFILE_KEYS.map((key) => (
              <option key={key} value={key}>
                {key.charAt(0).toUpperCase() + key.slice(1)}
              </option>
            ))}
          </select>
        </section>

        {profileQuery.isPending && (
          <div className="mt-8 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Memuat matriks...
          </div>
        )}

        {profileQuery.isError && (
          <p className="mt-6 rounded-md border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
            Gagal mengambil data profil. Periksa koneksi backend dan MongoDB.
          </p>
        )}

        {matrix.length === 5 && profileQuery.data && (
          <>
            <section className="mt-8">
              <h2 className="text-lg font-bold uppercase">
                Matriks Perbandingan
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                Pilih nilai perbandingan. Nilai kebalikannya akan diperbarui
                otomatis.
              </p>

              <div className="mt-4 overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[650px] text-center text-xs">
                  <thead className="bg-card">
                    <tr>
                      <th className="p-3 text-left">Kriteria</th>

                      {profileQuery.data.criteria.map((key) => (
                        <th key={key} className="p-3">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {matrix.map((row, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="p-3 text-left font-semibold">
                          {profileQuery.data?.criteria[i]}
                        </td>

                        {row.map((value, j) => (
                          <td key={j} className="p-2">
                            {i === j ? (
                              <span className="font-mono">1</span>
                            ) : i < j ? (
                              <select
                                value={value}
                                onChange={(event) =>
                                  updateComparison(
                                    i,
                                    j,
                                    Number(event.target.value),
                                  )
                                }
                                className="w-20 rounded border border-border bg-background px-1 py-2 font-mono"
                              >
                                {[
                                  9,
                                  7,
                                  5,
                                  3,
                                  1,
                                  1 / 3,
                                  1 / 5,
                                  1 / 7,
                                  1 / 9,
                                ].map((option) => (
                                  <option key={option} value={option}>
                                    {option >= 1
                                      ? option
                                      : `1/${Math.round(1 / option)}`}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="font-mono text-muted-foreground">
                                {fmt(value, 4)}
                              </span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="mt-8 rounded-lg border border-border bg-card p-5">
              <h2 className="text-lg font-bold uppercase">
                Bobot Final Kriteria
              </h2>

              <p className="mt-1 text-xs text-muted-foreground">
                Bobot berikut berasal langsung dari perhitungan AHP backend dan
                digunakan oleh sistem rekomendasi.
              </p>

              <div className="mt-5 space-y-4">
                {finalWeights.map((item) => {
                  const percentage = item.weight * 100;

                  return (
                    <div key={item.key}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span>{item.label || item.key}</span>

                        <span className="font-mono">{fmt(percentage, 2)}%</span>
                      </div>

                      <div className="h-2 overflow-hidden rounded bg-zinc-800">
                        <div
                          className="h-full rounded bg-brand"
                          style={{
                            width: `${percentage}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasChanges && (
                <p className="mt-5 text-xs text-amber-500">
                  Matriks memiliki perubahan yang belum disimpan. Bobot di atas
                  masih menggunakan hasil perhitungan terakhir yang tersimpan di
                  backend.
                </p>
              )}
            </section>

            <section className="mt-8 rounded-lg border border-border bg-card p-5">
              <h2 className="text-lg font-bold uppercase">
                Konsistensi Matriks
              </h2>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Consistency Ratio (CR)
                  </p>
                  <p className="mt-1 text-xl font-bold font-mono">
                    {fmt(profileQuery.data.consistency.cr, 4)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground">
                    Status Konsistensi
                  </p>
                  <p className="mt-1 text-xl font-bold">
                    {profileQuery.data.consistency.consistent
                      ? "Konsisten"
                      : "Tidak Konsisten"}
                  </p>
                </div>
              </div>
            </section>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={resetMatrix}
                disabled={!hasChanges || mutation.isPending}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Reset
              </Button>

              <Button
                onClick={() => mutation.mutate()}
                disabled={!hasChanges || mutation.isPending}
              >
                {mutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                Simpan Matriks
              </Button>
            </div>

            {message && (
              <p className="mt-4 rounded-md border border-border bg-card p-4 text-sm">
                {message}
              </p>
            )}

            <p className="mt-3 text-xs text-muted-foreground">
              Backend akan menolak penyimpanan jika CR lebih dari 0,1. Bobot
              lama tetap berlaku jika penilaian tidak konsisten.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
