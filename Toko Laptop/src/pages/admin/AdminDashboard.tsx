import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  ExternalLink,
  LogOut,
  ShieldCheck,
  TriangleAlert,
  Zap,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { useMe } from "@/lib/auth";
import { endSession } from "@/lib/session";
import { cn } from "@/lib/utils";

/* Mirror Pydantic backend/models/spk.py (WeightProfile) — sinkronkan bila model berubah. */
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

const fmt = (v: number, d = 3) => v.toFixed(d).replace(".", ",");

export default function AdminDashboard() {
  const { data: me } = useMe();
  const profiles = useQuery({
    queryKey: ["spk", "profiles"],
    queryFn: () => apiGet<WeightProfile[]>("/spk/profiles"),
  });

  return (
    <div
      className="min-h-screen bg-background"
      data-testid="admin-dashboard-page"
    >
      <header className="border-b border-border bg-card/60 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white">
            <Zap className="h-4.5 w-4.5" strokeWidth={2.5} />
          </span>
          <span className="font-heading text-base font-bold uppercase tracking-wider">
            Tech<span className="text-brand">Store</span>
          </span>
          <span className="rounded-sm border border-brand/40 bg-brand/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-brand">
            Admin
          </span>
          <div className="ml-auto flex items-center gap-3">
            <span
              className="hidden font-mono text-xs text-zinc-400 sm:inline"
              data-testid="admin-user-email"
            >
              {me?.email}
            </span>
            <Button
              variant="outline"
              size="sm"
              data-testid="admin-logout-button"
              onClick={() => endSession()}
              className="font-mono text-[10px] font-bold uppercase tracking-wider"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.3em] text-brand">
          {"// "}Dashboard
        </p>
        <h1
          className="mt-3 font-heading text-3xl font-bold uppercase tracking-tight"
          data-testid="admin-dashboard-title"
        >
          Selamat datang, Admin
        </h1>
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Masuk sebagai{" "}
          <span className="font-mono text-zinc-200">{me?.email}</span> · role{" "}
          <span className="font-mono text-brand" data-testid="admin-user-role">
            {me?.role}
          </span>
        </p>

        <section className="mt-10" data-testid="admin-profiles-section">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold uppercase tracking-wide">
                Status Bobot Profil AHP
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Ringkasan baca-saja. Pengaturan matriks perbandingan tersedia di
                tahap berikutnya.
              </p>
            </div>
            <Link
              to="/rekomendasi"
              data-testid="admin-view-store-link"
              className={buttonVariants({
                variant: "outline",
                size: "sm",
                className: "font-mono text-[10px] uppercase tracking-wider",
              })}
            >
              Lihat Toko <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          {profiles.isPending && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-lg border border-border bg-card"
                />
              ))}
            </div>
          )}

          {profiles.isError && (
            <p
              className="mt-6 rounded-md border border-brand/40 bg-brand/10 p-4 text-sm text-red-200"
              data-testid="admin-profiles-error"
            >
              Gagal memuat profil bobot. Coba muat ulang halaman.
            </p>
          )}

          {profiles.data && (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {profiles.data.map((p) => (
                <article
                  key={p.key}
                  data-testid={`admin-profile-card-${p.key}`}
                  className="rounded-lg border border-border bg-card p-5 transition-colors hover:border-brand/40"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-heading text-base font-bold uppercase tracking-wide">
                      {p.label}
                    </h3>
                    <span
                      data-testid={`admin-profile-status-${p.key}`}
                      className={cn(
                        "flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider",
                        p.consistency.consistent
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                          : "border-amber-500/40 bg-amber-500/10 text-amber-400",
                      )}
                    >
                      {p.consistency.consistent ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <TriangleAlert className="h-3 w-3" />
                      )}
                      CR {fmt(p.consistency.cr)}
                    </span>
                  </div>
                  <div className="mt-4 space-y-2">
                    {p.weights.map((w) => (
                      <div
                        key={w.key}
                        className="flex items-center gap-3 text-xs"
                      >
                        <span className="w-20 shrink-0 text-zinc-400">
                          {w.label}
                        </span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
                          <span
                            className="block h-full rounded-full bg-brand"
                            style={{ width: `${w.weight * 100}%` }}
                          />
                        </span>
                        <span className="w-12 text-right font-mono text-zinc-200">
                          {(w.weight * 100).toFixed(1).replace(".", ",")}%
                        </span>
                      </div>
                    ))}
                  </div>
                  <Link
                    to={`/admin/ahp?profile=${p.key}`}
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                      className:
                        "mt-4 w-full font-mono text-[10px] uppercase tracking-wider",
                    })}
                  >
                    Kelola AHP
                  </Link>
                  <p className="mt-4 font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                    Diperbarui {new Date(p.updated_at).toLocaleString("id-ID")}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="mt-10 rounded-lg border border-border bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-lg font-bold uppercase tracking-wide">
                Manajemen Laptop
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Tambah, edit, dan hapus data laptop dalam katalog TechStore.
              </p>
            </div>

            <Link
              to="/admin/laptops"
              className={buttonVariants({
                variant: "default",
                size: "sm",
                className: "font-mono text-[10px] uppercase tracking-wider",
              })}
            >
              Kelola Laptop
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
