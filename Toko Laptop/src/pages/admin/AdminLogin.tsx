import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginErrorMessage, useLogin, useMe } from "@/lib/auth";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

interface FieldErrors {
  email?: string;
  password?: string;
}

export default function AdminLogin() {
  const navigate = useNavigate();
  const { data: me } = useMe();
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  if (me?.role === "admin") return <Navigate to="/admin" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: FieldErrors = {};
    if (!email.trim()) next.email = "Email wajib diisi.";
    else if (!EMAIL_RE.test(email.trim()))
      next.email = "Format email tidak valid.";
    if (!password) next.password = "Password wajib diisi.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    login.mutate(
      { email: email.trim(), password },
      {
        onSuccess: () => {
          setPassword("");
          navigate("/admin", {
            replace: true,
          });
        },
        onError: () => setPassword(""),
      },
    );
  };

  return (
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12"
      data-testid="admin-login-page"
    >
      <div className="bg-grid pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[640px] -translate-x-1/2 rounded-full bg-brand/12 blur-[120px]" />

      <div className="relative w-full max-w-md">
        <Link
          to="/"
          data-testid="admin-login-back-link"
          className="mb-6 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-500 transition-colors hover:text-brand"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke toko
        </Link>

        <div className="rounded-xl border border-border bg-card/90 p-8 shadow-glow-red backdrop-blur-sm">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-brand text-white shadow-glow-red">
              <Zap className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <span className="font-heading text-lg font-bold uppercase tracking-wider">
              Tech<span className="text-brand">Store</span>
            </span>
            <span className="ml-auto rounded-sm border border-brand/40 bg-brand/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-brand">
              Admin
            </span>
          </div>

          <h1 className="mt-8 font-heading text-2xl font-bold uppercase tracking-tight">
            Masuk Panel Admin
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Khusus pengelola TechStore untuk mengatur bobot kriteria SPK.
          </p>

          {login.isError && (
            <div
              role="alert"
              data-testid="admin-login-error"
              className="mt-6 flex items-start gap-2.5 rounded-md border border-brand/40 bg-brand/10 px-3.5 py-3 text-sm text-red-200"
            >
              <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              {loginErrorMessage(login.error)}
            </div>
          )}

          <form
            onSubmit={submit}
            noValidate
            className="mt-6 grid gap-5"
            data-testid="admin-login-form"
          >
            <div className="grid gap-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="username"
                data-testid="admin-login-email-input"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((p) => ({ ...p, email: undefined }));
                }}
                placeholder="admin@techstore.local"
                aria-invalid={Boolean(errors.email)}
                className="h-10"
              />
              {errors.email && (
                <p
                  className="text-xs text-brand"
                  data-testid="admin-login-email-error"
                >
                  {errors.email}
                </p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="admin-password">Password</Label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  data-testid="admin-login-password-input"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrors((p) => ({ ...p, password: undefined }));
                  }}
                  placeholder="••••••••••"
                  aria-invalid={Boolean(errors.password)}
                  className="h-10 pr-10"
                />
                <button
                  type="button"
                  data-testid="admin-login-toggle-password"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-500 transition-colors hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p
                  className="text-xs text-brand"
                  data-testid="admin-login-password-error"
                >
                  {errors.password}
                </p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={login.isPending}
              data-testid="admin-login-submit-button"
              className="mt-1 h-11 font-mono text-xs font-bold uppercase tracking-[0.15em] shadow-glow-red"
            >
              {login.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {login.isPending ? "Memeriksa..." : "Masuk"}
            </Button>
          </form>

          <p className="mt-6 border-t border-border pt-4 font-mono text-[10px] uppercase leading-relaxed tracking-[0.15em] text-zinc-600">
            Tidak ada pendaftaran publik · akun admin dibuat oleh pengelola
            sistem
          </p>
        </div>
      </div>
    </div>
  );
}
