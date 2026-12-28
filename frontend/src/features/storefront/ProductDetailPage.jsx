import React, { useEffect, useState } from "react";
import { getStockBadge } from "./catalogUtils";

const variantLabel = (variant) =>
  [variant.size, variant.color].filter(Boolean).join(" / ") || variant.sku;

export default function ProductDetailPage({
  product,
  onBack,
  onAddToCart,
  onBuyNow,
}) {
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [openSpecs, setOpenSpecs] = useState(true);

  useEffect(() => {
    if (!product) return;
    setSelectedVariantId(product.variants?.[0]?.id || "");
    setSelectedImage(0);
    setQty(1);
  }, [product]);

  if (!product) return null;

  const selectedVariant =
    product.variants?.find((variant) => variant.id === selectedVariantId) || null;
  const stock = selectedVariant?.stock_qty ?? product.stock_qty;
  const price = Number(selectedVariant?.price_override ?? product.price);
  const badge = getStockBadge(stock, product.min_stock_threshold);
  const maxQty = Math.max(0, stock);
  const selectedImageUrl = product.images?.[selectedImage]?.url || "";

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <button
        type="button"
        onClick={onBack}
        className="mb-5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        &larr; Back to Catalog
      </button>

      <div className="grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            {selectedImageUrl ? (
              <img
                src={selectedImageUrl}
                alt={product.images?.[selectedImage]?.alt_text || product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No image
              </div>
            )}
          </div>
          <div className="mt-3 flex gap-2">
            {(product.images || []).map((image, i) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setSelectedImage(i)}
                className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${
                  selectedImage === i ? "border-slate-900" : "border-slate-200"
                }`}
              >
                <img
                  src={image.url}
                  alt={image.alt_text || ""}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {product.category_name || "Uncategorized"}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{product.name}</h1>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{price.toLocaleString("en-IN")}
          </p>

          <div className="mt-2">
            <span
              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
            >
              {badge.label}
            </span>
          </div>

          <p className="mt-4 text-sm text-slate-600">{product.description}</p>

          {product.variants?.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Variant</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                      selectedVariantId === variant.id
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-300 text-slate-700 hover:border-slate-900"
                    }`}
                  >
                    {variantLabel(variant)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center gap-3">
            <span className="text-xs font-semibold uppercase text-slate-500">Qty</span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="h-9 w-9 rounded-lg border border-slate-300 font-medium hover:bg-slate-50"
            >
              −
            </button>
            <span className="min-w-6 text-center text-sm font-semibold">{qty}</span>
            <button
              type="button"
              disabled={maxQty === 0}
              onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
              className="h-9 w-9 rounded-lg border border-slate-300 font-medium hover:bg-slate-50 disabled:opacity-40"
            >
              +
            </button>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              disabled={maxQty === 0}
              onClick={() =>
                onAddToCart?.({
                  product,
                  product_id: product.id,
                  variant_id: selectedVariant?.id ?? null,
                  name: product.name,
                  price,
                  stock,
                  stock_qty: stock,
                  variant: selectedVariant,
                  qty,
                })
              }
              className="flex-1 rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              Add to Cart
            </button>
            <button
              type="button"
              disabled={maxQty === 0}
              onClick={() =>
                onBuyNow?.({
                  product,
                  product_id: product.id,
                  variant_id: selectedVariant?.id ?? null,
                  name: product.name,
                  price,
                  stock,
                  stock_qty: stock,
                  variant: selectedVariant,
                  qty,
                })
              }
              className="flex-1 rounded-lg border border-slate-900 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Buy Now
            </button>
          </div>

          <div className="mt-6 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setOpenSpecs((s) => !s)}
              className="flex w-full items-center justify-between text-sm font-semibold text-slate-900"
            >
              <span>Product Specs</span>
              <span>{openSpecs ? "−" : "+"}</span>
            </button>
            {openSpecs && (
              <p className="mt-2 text-sm text-slate-600">
                SKU: {selectedVariant?.sku || product.sku} · Category:{" "}
                {product.category_name || "Uncategorized"} ·{" "}
                {maxQty > 0 ? "Available for immediate dispatch" : "Currently out of stock"}
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}