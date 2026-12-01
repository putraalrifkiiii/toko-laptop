import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Product } from "@/data/products";
import { apiGet } from "@/lib/api";

export interface CartItem {
  productId: string;
  qty: number;
}

export interface CartLine {
  product: Product;
  qty: number;
}

interface CartContextValue {
  items: CartItem[];
  lines: CartLine[];
  count: number;
  subtotal: number;
  loading: boolean;
  error: string;
  add: (productId: string, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  refreshProducts: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "techstore.cart.v1";

function load(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) return [];

    const parsed = JSON.parse(raw) as CartItem[];

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item) =>
        typeof item.productId === "string" &&
        typeof item.qty === "number" &&
        Number.isFinite(item.qty) &&
        item.qty > 0,
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(load);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await apiGet<Product[]>("/products");

      setProducts(data);

      // Hapus item yang produknya sudah tidak tersedia di database.
      const validIds = new Set(data.map((product) => product.id));

      setItems((prev) => prev.filter((item) => validIds.has(item.productId)));
    } catch (err) {
      console.error("Gagal mengambil produk keranjang:", err);
      setError("Gagal memuat produk. Periksa koneksi backend.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProducts();
  }, [refreshProducts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Abaikan jika localStorage tidak tersedia.
    }
  }, [items]);

  const add = useCallback((productId: string, qty = 1) => {
    if (qty <= 0) return;

    setItems((prev) => {
      const existing = prev.find((item) => item.productId === productId);

      if (existing) {
        return prev.map((item) =>
          item.productId === productId
            ? { ...item, qty: Math.min(99, item.qty + qty) }
            : item,
        );
      }

      return [...prev, { productId, qty: Math.min(99, qty) }];
    });
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    setItems((prev) =>
      qty <= 0
        ? prev.filter((item) => item.productId !== productId)
        : prev.map((item) =>
            item.productId === productId
              ? { ...item, qty: Math.min(99, qty) }
              : item,
          ),
    );
  }, []);

  const remove = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clear = useCallback(() => {
    setItems([]);
  }, []);

  const lines = useMemo<CartLine[]>(() => {
    return items
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);

        return product ? { product, qty: item.qty } : null;
      })
      .filter((line): line is CartLine => line !== null);
  }, [items, products]);

  const count = useMemo(
    () => lines.reduce((sum, line) => sum + line.qty, 0),
    [lines],
  );

  const subtotal = useMemo(
    () => lines.reduce((sum, line) => sum + line.qty * line.product.price, 0),
    [lines],
  );

  const value = useMemo(
    () => ({
      items,
      lines,
      count,
      subtotal,
      loading,
      error,
      add,
      setQty,
      remove,
      clear,
      refreshProducts,
    }),
    [
      items,
      lines,
      count,
      subtotal,
      loading,
      error,
      add,
      setQty,
      remove,
      clear,
      refreshProducts,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);

  if (!ctx) {
    throw new Error("useCart harus dipakai di dalam CartProvider");
  }

  return ctx;
}
