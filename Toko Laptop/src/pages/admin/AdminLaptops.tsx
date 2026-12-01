import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Package,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { apiGet, apiPost, apiRequest, ApiError } from "@/lib/api";

// =====================================
// TYPES
// =====================================

interface SpecRow {
  label: string;
  value: string;
}

interface CategoryData {
  slug: string;
  label: string;
}

interface ProductData {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  oldPrice?: number;
  rating?: number;
  reviews?: number;
  stock?: "in" | "low" | "out";
  image?: string;
  gallery?: string[];
  tags?: string[];
  description?: string;
  specs?: SpecRow[];
  spk?: {
    cpu: number;
    gpu: number;
    ramGb: number;
    storageGb: number;
  };
}

interface ProductPayload {
  name: string;
  brand: string;
  category: string;
  price: number;
  oldPrice?: number;
  rating: number;
  reviews: number;
  stock: "in" | "low" | "out";
  image: string;
  gallery: string[];
  tags: string[];
  description: string;
  specs: SpecRow[];
  spk?: ProductData["spk"];
}

const DEFAULT_SPECS: SpecRow[] = [
  { label: "Processor", value: "" },
  { label: "GPU", value: "" },
  { label: "RAM", value: "" },
  { label: "Storage", value: "" },
];

const formatPrice = (price: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(price);

const getErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    const body = error.body;

    if (typeof body === "object" && body !== null && "detail" in body) {
      return String(body.detail);
    }
  }

  return error instanceof Error ? error.message : "Terjadi kesalahan.";
};

// =====================================
// COMPONENT
// =====================================

export default function AdminLaptops() {
  const queryClient = useQueryClient();

  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductData | null>(
    null,
  );
  const [selectedCategory, setSelectedCategory] = useState("laptop");
  const [specRows, setSpecRows] = useState<SpecRow[]>(DEFAULT_SPECS);
  const [categoryFilter, setCategoryFilter] = useState("all");

  // DATA PRODUK
  const products = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => apiGet<ProductData[]>("/products"),
  });

  // DATA KATEGORI
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<CategoryData[]>("/categories"),
  });

  const closeForm = () => {
    setShowForm(false);
    setEditingProduct(null);
    setSelectedCategory("laptop");
    setSpecRows(DEFAULT_SPECS.map((spec) => ({ ...spec })));
  };

  const openCreateForm = () => {
    setEditingProduct(null);
    setSelectedCategory("laptop");
    setSpecRows(DEFAULT_SPECS.map((spec) => ({ ...spec })));
    setShowForm(true);
  };

  const openEditForm = (product: ProductData) => {
    setEditingProduct(product);
    setSelectedCategory(product.category);
    setSpecRows(
      product.specs?.length ? product.specs.map((spec) => ({ ...spec })) : [],
    );
    setShowForm(true);
  };

  const refreshProducts = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
      queryClient.invalidateQueries({ queryKey: ["categories"] }),
    ]);
  };

  // CREATE
  const createProduct = useMutation({
    mutationFn: (data: ProductData) => apiPost<ProductData>("/products", data),
    onSuccess: async () => {
      await refreshProducts();
      closeForm();
    },
  });

  // UPDATE
  const updateProduct = useMutation({
    mutationFn: ({ id, data }: { id: string; data: ProductPayload }) =>
      apiRequest<ProductData>(`/products/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: async () => {
      await refreshProducts();
      closeForm();
    },
  });

  // DELETE
  const deleteProduct = useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ message: string; id: string }>(`/products/${id}`, {
        method: "DELETE",
      }),
    onSuccess: refreshProducts,
  });

  // SPESIFIKASI
  const updateSpec = (index: number, field: keyof SpecRow, value: string) => {
    setSpecRows((current) =>
      current.map((spec, i) =>
        i === index ? { ...spec, [field]: value } : spec,
      ),
    );
  };

  const addSpec = () => {
    setSpecRows((current) => [...current, { label: "", value: "" }]);
  };

  const removeSpec = (index: number) => {
    setSpecRows((current) => current.filter((_, i) => i !== index));
  };

  // SUBMIT
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const specs = specRows
      .map((spec) => ({
        label: spec.label.trim(),
        value: spec.value.trim(),
      }))
      .filter((spec) => spec.label && spec.value);

    const oldPriceValue = String(formData.get("oldPrice") ?? "").trim();

    const payload: ProductPayload = {
      name: String(formData.get("name")).trim(),
      brand: String(formData.get("brand")).trim(),
      category: selectedCategory,
      price: Number(formData.get("price")),
      ...(oldPriceValue ? { oldPrice: Number(oldPriceValue) } : {}),
      rating: Number(formData.get("rating")),
      reviews: Number(formData.get("reviews")),
      stock: String(formData.get("stock")) as "in" | "low" | "out",
      image: String(formData.get("image") ?? "").trim(),
      gallery: String(formData.get("gallery") ?? "")
        .split("\n")
        .map((url) => url.trim())
        .filter(Boolean),
      tags: String(formData.get("tags") ?? "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      description: String(formData.get("description") ?? "").trim(),
      specs,
      ...(selectedCategory === "laptop"
        ? {
            spk: {
              cpu: Number(formData.get("cpu")),
              gpu: Number(formData.get("gpu")),
              ramGb: Number(formData.get("ramGb")),
              storageGb: Number(formData.get("storageGb")),
            },
          }
        : {}),
    };

    if (editingProduct) {
      updateProduct.mutate({
        id: editingProduct.id,
        data: payload,
      });
    } else {
      const id = String(formData.get("id")).trim();

      createProduct.mutate({
        id,
        ...payload,
      });
    }
  };

  const isSaving = createProduct.isPending || updateProduct.isPending;

  const formError = createProduct.isError
    ? getErrorMessage(createProduct.error)
    : updateProduct.isError
      ? getErrorMessage(updateProduct.error)
      : null;

  const filteredProducts =
    products.data?.filter(
      (product) =>
        categoryFilter === "all" || product.category === categoryFilter,
    ) ?? [];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/60">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
          <Package className="h-6 w-6 text-brand" />
          <span className="font-heading font-bold uppercase tracking-wider">
            Tech<span className="text-brand">Store</span>
          </span>
          <span className="text-xs text-muted-foreground">/ Admin Produk</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <Link
          to="/admin"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Dashboard
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-brand">
              // Product Management
            </p>
            <h1 className="mt-2 font-heading text-3xl font-bold uppercase">
              Data Produk
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Kelola seluruh katalog produk TechStore dari database.
            </p>
          </div>

          <Button onClick={() => (showForm ? closeForm() : openCreateForm())}>
            {showForm ? (
              <X className="mr-2 h-4 w-4" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            {showForm ? "Tutup Form" : "Tambah Produk"}
          </Button>
        </div>

        {showForm && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {editingProduct ? "Edit Produk" : "Tambah Produk Baru"}
              </CardTitle>
            </CardHeader>

            <CardContent>
              <form
                key={editingProduct?.id ?? "create"}
                className="space-y-7"
                onSubmit={handleSubmit}
              >
                {/* INFORMASI PRODUK */}
                <section className="space-y-4">
                  <h3 className="text-sm font-semibold">Informasi Produk</h3>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>ID Produk</Label>
                      <Input
                        name="id"
                        defaultValue={editingProduct?.id ?? ""}
                        placeholder="contoh: lenovo-ideapad-slim-5"
                        required
                        disabled={!!editingProduct}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Nama Produk</Label>
                      <Input
                        name="name"
                        defaultValue={editingProduct?.name ?? ""}
                        placeholder="Nama produk"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Brand</Label>
                      <Input
                        name="brand"
                        defaultValue={editingProduct?.brand ?? ""}
                        placeholder="Contoh: Lenovo"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Kategori</Label>
                      <select
                        value={selectedCategory}
                        onChange={(event) =>
                          setSelectedCategory(event.target.value)
                        }
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        required
                      >
                        {categories.data?.map((category) => (
                          <option key={category.slug} value={category.slug}>
                            {category.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label>Harga (Rupiah)</Label>
                      <Input
                        name="price"
                        type="number"
                        min="1"
                        defaultValue={editingProduct?.price ?? ""}
                        placeholder="7999999"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Harga Sebelum Diskon (Opsional)</Label>
                      <Input
                        name="oldPrice"
                        type="number"
                        min="1"
                        defaultValue={editingProduct?.oldPrice ?? ""}
                        placeholder="8999999"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Rating Produk (0–5)</Label>
                      <Input
                        name="rating"
                        type="number"
                        min="0"
                        max="5"
                        step="0.1"
                        defaultValue={editingProduct?.rating ?? 0}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Jumlah Ulasan</Label>
                      <Input
                        name="reviews"
                        type="number"
                        min="0"
                        step="1"
                        defaultValue={editingProduct?.reviews ?? 0}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Status Stok</Label>
                      <select
                        name="stock"
                        defaultValue={editingProduct?.stock ?? "in"}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      >
                        <option value="in">Tersedia</option>
                        <option value="low">Stok Menipis</option>
                        <option value="out">Stok Habis</option>
                      </select>
                    </div>
                  </div>
                </section>

                {/* GAMBAR */}
                <section className="space-y-4">
                  <h3 className="text-sm font-semibold">Gambar Produk</h3>

                  <div className="space-y-2">
                    <Label>URL Gambar Utama</Label>
                    <Input
                      name="image"
                      defaultValue={editingProduct?.image ?? ""}
                      placeholder="https://example.com/image.jpg"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>URL Galeri Gambar</Label>
                    <textarea
                      name="gallery"
                      defaultValue={editingProduct?.gallery?.join("\n") ?? ""}
                      rows={3}
                      placeholder={"Satu URL setiap baris"}
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    />
                  </div>
                </section>

                {/* DESKRIPSI DAN TAG */}
                <section className="space-y-4">
                  <h3 className="text-sm font-semibold">
                    Deskripsi dan Tag Produk
                  </h3>

                  <div className="space-y-2">
                    <Label>Deskripsi</Label>
                    <textarea
                      name="description"
                      defaultValue={editingProduct?.description ?? ""}
                      rows={4}
                      placeholder="Deskripsi produk..."
                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Tag Produk</Label>
                    <Input
                      name="tags"
                      defaultValue={editingProduct?.tags?.join(", ") ?? ""}
                      placeholder="gaming, laptop, asus"
                    />
                    <p className="text-xs text-muted-foreground">
                      Pisahkan setiap tag menggunakan koma.
                    </p>
                  </div>
                </section>

                {/* AHP KHUSUS LAPTOP */}
                {selectedCategory === "laptop" && (
                  <section className="space-y-4">
                    <div>
                      <h3 className="text-sm font-semibold">
                        Data Perhitungan AHP
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Data numerik ini digunakan untuk perhitungan rekomendasi
                        laptop.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Skor Processor (1–100)</Label>
                        <Input
                          name="cpu"
                          type="number"
                          min="0.01"
                          max="100"
                          step="any"
                          defaultValue={editingProduct?.spk?.cpu ?? ""}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>Skor GPU (1–100)</Label>
                        <Input
                          name="gpu"
                          type="number"
                          min="0.01"
                          max="100"
                          step="any"
                          defaultValue={editingProduct?.spk?.gpu ?? ""}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>RAM (GB)</Label>
                        <Input
                          name="ramGb"
                          type="number"
                          min="1"
                          step="any"
                          defaultValue={editingProduct?.spk?.ramGb ?? ""}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>Storage (GB)</Label>
                        <Input
                          name="storageGb"
                          type="number"
                          min="1"
                          step="any"
                          defaultValue={editingProduct?.spk?.storageGb ?? ""}
                          required
                        />
                      </div>
                    </div>
                  </section>
                )}

                {/* SPESIFIKASI */}
                <section className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold">
                        Spesifikasi Produk
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Informasi yang ditampilkan di halaman detail produk.
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addSpec}
                    >
                      <Plus className="mr-2 h-4 w-4" />
                      Tambah Spesifikasi
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {specRows.map((spec, index) => (
                      <div
                        key={index}
                        className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[1fr_2fr_auto]"
                      >
                        <div className="space-y-2">
                          <Label>Nama Spesifikasi</Label>
                          <Input
                            value={spec.label}
                            onChange={(event) =>
                              updateSpec(index, "label", event.target.value)
                            }
                            placeholder="Processor"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label>Detail Spesifikasi</Label>
                          <Input
                            value={spec.value}
                            onChange={(event) =>
                              updateSpec(index, "value", event.target.value)
                            }
                            placeholder="Intel Core i7"
                          />
                        </div>

                        <div className="flex items-end">
                          <Button
                            type="button"
                            size="icon"
                            variant="destructive"
                            title="Hapus spesifikasi"
                            onClick={() => removeSpec(index)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}

                    {specRows.length === 0 && (
                      <p className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-muted-foreground">
                        Belum ada spesifikasi.
                      </p>
                    )}
                  </div>
                </section>

                {formError && (
                  <p className="text-sm text-destructive">{formError}</p>
                )}

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={closeForm}>
                    Batal
                  </Button>

                  <Button type="submit" disabled={isSaving}>
                    {isSaving
                      ? "Menyimpan..."
                      : editingProduct
                        ? "Simpan Perubahan"
                        : "Simpan Produk"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {deleteProduct.isError && (
          <p className="text-sm text-destructive">
            Gagal menghapus produk: {getErrorMessage(deleteProduct.error)}
          </p>
        )}

        {/* DAFTAR PRODUK */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">
                Daftar Produk ({filteredProducts.length})
              </CardTitle>

              <div className="flex flex-wrap gap-2">
                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="all">Semua Kategori</option>
                  {categories.data?.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.label}
                    </option>
                  ))}
                </select>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => products.refetch()}
                  disabled={products.isFetching}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh
                </Button>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            {products.isLoading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Memuat data produk...
              </p>
            ) : products.isError ? (
              <div className="py-8 text-center">
                <p className="text-sm text-destructive">
                  Gagal mengambil data produk.
                </p>
                <Button
                  className="mt-4"
                  variant="outline"
                  onClick={() => products.refetch()}
                >
                  Coba Lagi
                </Button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Tidak ada produk pada kategori ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase text-muted-foreground">
                      <th className="p-3">Produk</th>
                      <th className="p-3">Kategori</th>
                      <th className="p-3">Harga</th>
                      <th className="p-3">Rating</th>
                      <th className="p-3">Stok</th>
                      <th className="p-3">Aksi</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredProducts.map((item) => (
                      <tr key={item.id} className="border-b border-border">
                        <td className="p-3">
                          <p className="font-semibold">{item.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.brand}
                          </p>
                        </td>

                        <td className="p-3">{item.category}</td>

                        <td className="whitespace-nowrap p-3">
                          {formatPrice(item.price)}
                        </td>

                        <td className="whitespace-nowrap p-3">
                          {item.rating ?? 0} ({item.reviews ?? 0})
                        </td>

                        <td className="p-3">
                          {item.stock === "out"
                            ? "Habis"
                            : item.stock === "low"
                              ? "Menipis"
                              : "Tersedia"}
                        </td>

                        <td className="p-3">
                          <div className="flex gap-1">
                            <Button
                              size="icon"
                              variant="outline"
                              title="Edit produk"
                              disabled={deleteProduct.isPending}
                              onClick={() => openEditForm(item)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>

                            <Button
                              size="icon"
                              variant="destructive"
                              title="Hapus produk"
                              disabled={deleteProduct.isPending}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Yakin ingin menghapus ${item.name}?`,
                                  )
                                ) {
                                  deleteProduct.mutate(item.id);
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
