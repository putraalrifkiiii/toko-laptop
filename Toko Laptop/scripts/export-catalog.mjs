import { mkdir, writeFile } from "node:fs/promises";
import { PRODUCTS, CATEGORIES } from "../temp-catalog/products.js";

const outputDir = new URL("../backend/data/", import.meta.url);

await mkdir(outputDir, { recursive: true });

const catalog = {
  products: PRODUCTS,
  categories: CATEGORIES,
};

const outputFile = new URL("catalog.json", outputDir);

await writeFile(outputFile, JSON.stringify(catalog, null, 2), "utf-8");

console.log("=== EKSPOR KATALOG BERHASIL ===");
console.log(`Jumlah produk: ${PRODUCTS.length}`);
console.log(`Jumlah kategori: ${CATEGORIES.length}`);
console.log(`File: ${outputFile.pathname}`);
