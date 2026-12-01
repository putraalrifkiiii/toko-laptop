import { useMutation, useQuery } from "@tanstack/react-query";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { beginSession } from "@/lib/session";

/* Mirror Pydantic backend/models/auth.py — sinkronkan bila model berubah. */
export interface AdminUser {
  id: string;
  email: string;
  role: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/* access_token dikembalikan backend untuk klien API (curl /docs).
 * Frontend SENGAJA tidak menyimpannya — browser memakai cookie httpOnly. */
export interface LoginResponse {
  user: AdminUser;
  access_token: string;
  token_type: string;
  expires_in: number;
}

export const ME_QUERY_KEY = ["auth", "me"] as const;

/** Pengguna yang sedang login, atau null bila belum login (401). */
export function useMe() {
  return useQuery<AdminUser | null>({
    queryKey: ME_QUERY_KEY,
    queryFn: async () => {
      try {
        return await apiGet<AdminUser>("/auth/me");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useLogin() {
  return useMutation({
    mutationFn: async (body: LoginRequest) => {
      const res = await apiPost<LoginResponse>("/auth/login", body);
      // hanya data user yang dipakai; token tidak disimpan di JS
      return res.user;
    },
    onSuccess: () => beginSession(),
  });
}

/** Pesan error ramah (Bahasa Indonesia) dari ApiError backend. */
export function loginErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const detail = (err.body as { detail?: unknown } | null)?.detail;
    if (typeof detail === "string") return detail;
    if (err.status === 401) return "Email atau password salah.";
    if (err.status === 422) return "Periksa kembali format email dan password.";
  }
  return "Tidak dapat terhubung ke server. Coba lagi beberapa saat.";
}
