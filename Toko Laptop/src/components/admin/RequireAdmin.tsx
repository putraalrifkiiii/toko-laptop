import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/lib/auth";
import { endSession } from "@/lib/session";

/** Penjaga rute admin: belum login -> /admin/login, login bukan admin -> layar 403. */
export default function RequireAdmin({ children }: { children: ReactNode }) {
  const { data: user, isPending, isError } = useMe();

  if (isPending) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-background"
        data-testid="admin-guard-loading"
      >
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-background p-6 text-center"
        data-testid="admin-guard-error"
      >
        <p className="text-sm text-muted-foreground">
          Tidak dapat memeriksa sesi login. Muat ulang halaman.
        </p>
      </div>
    );
  }

  if (!user) return <Navigate to="/admin/login" replace />;

  if (user.role !== "admin") {
    return (
      <div
        className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-6 text-center"
        data-testid="admin-guard-forbidden"
      >
        <ShieldAlert className="h-10 w-10 text-brand" />
        <div>
          <p className="font-heading text-xl font-bold uppercase">
            Akses Ditolak
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Akun ini tidak memiliki hak akses admin.
          </p>
        </div>
        <Button
          variant="outline"
          data-testid="admin-guard-logout-button"
          onClick={() => endSession("/admin/login")}
          className="font-mono text-xs uppercase tracking-wider"
        >
          Logout
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
