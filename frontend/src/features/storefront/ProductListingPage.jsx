import React, { useEffect, useMemo, useState } from "react";
import { getStockBadge } from "./catalogUtils";

export default function ProductListingPage({
  products = [],
  category = "All",
  searchQuery = "",
  onAddToCart,
  onSelectProduct,
  pageSize = 6,
}) {
  const [sortBy, setSortBy] = useState("featured");
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [category, searchQuery, onlyInStock, sortBy]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase();
    let list = products.filter((p) => {
      if (p.status !== "active") return false;
      const catMatch = category === "All" || p.category_name === category;
      const searchMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.category_name || "").toLowerCase().includes(q);
      const stockMatch = !onlyInStock || p.stock_qty > 0;
      return catMatch && searchMatch && stockMatch;
    });

    if (sortBy === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [products, category, searchQuery, onlyInStock, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const paginatedItems = filteredProducts.slice((page - 1) * pageSize, page * pageSize);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-bold text-slate-900">
            {category === "All" ? "All Products" : category}
          </h2>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(e) => setOnlyInStock(e.target.checked)}
            />
            In-stock only
          </label>
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="featured">Sort: Featured</option>
          <option value="price-asc">Price: Low to High</option>
          <option value="price-desc">Price: High to Low</option>
        </select>
      </div>

      {paginatedItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No products match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {paginatedItems.map((product) => {
            const badge = getStockBadge(product.stock_qty, product.min_stock_threshold);
            const out = product.stock_qty <= 0;

            return (
              <div
                key={product.id}
                className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md"
              >
                <div
                  onClick={() => onSelectProduct?.(product)}
                  className="relative mb-3 aspect-square cursor-pointer overflow-hidden rounded-lg bg-slate-100"
                >
                  <img
                    src={product.images?.[0]?.url}
                    alt={product.name}
                    className="h-full w-full object-cover group-hover:hidden"
                  />
                  <img
                    src={product.images?.[1]?.url || product.images?.[0]?.url}
                    alt={`${product.name} alternate`}
                    className="hidden h-full w-full object-cover group-hover:block"
                  />
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {product.category_name || "Uncategorized"}
                </p>
                <h3
                  onClick={() => onSelectProduct?.(product)}
                  className="mt-1 cursor-pointer truncate font-semibold text-slate-900 hover:text-indigo-600"
                >
                  {product.name}
                </h3>
                <div className="mt-3 flex items-center justify-between">
                  <span className="text-lg font-bold text-slate-900">
                    ₹{product.price.toLocaleString("en-IN")}
                  </span>
                  <button
                    type="button"
                    disabled={out}
                    onClick={() =>
                      onAddToCart?.({
                        product,
                        product_id: product.id,
                        variant_id: null,
                        name: product.name,
                        price: Number(product.price),
                        stock: product.stock_qty,
                        variant: null,
                        qty: 1,
                      })
                    }
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    {out ? "Sold Out" : "Quick Add"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8 flex items-center justify-center gap-3">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => p - 1)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-40"
        >
          Prev
        </button>
        <span className="text-sm text-slate-600">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => p + 1)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </main>
  );
}