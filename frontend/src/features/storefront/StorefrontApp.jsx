import React, { useEffect, useMemo, useState } from "react";
import {
  getCategories,
  getProduct,
  getProducts,
} from "./api";

function StockPill({ qty, threshold }) {
  if (qty <= 0) {
    return (
      <span className="rounded bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
        Out of Stock
      </span>
    );
  }
  if (qty <= threshold) {
    return (
      <span className="rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
        Only {qty} left
      </span>
    );
  }
  return (
    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
      In Stock
    </span>
  );
}

function money(value) {
  return Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

function imageUrl(product, index = 0) {
  const images = product?.images || [];
  const image = images[index] || images.find((item) => item.is_primary);
  return image?.url || "";
}

function variantLabel(variant) {
  return [variant.size, variant.color].filter(Boolean).join(" / ") || variant.sku;
}

function EmptyImage({ className = "" }) {
  return (
    <div
      className={`flex items-center justify-center bg-slate-100 text-xs text-slate-400 ${className}`}
      aria-label="No product image available"
    >
      No image
    </div>
  );
}

export default function StorefrontApp({
  cartCount: externalCartCount,
  onAddToCart,
  onBuyNow,
  onOpenCart,
  onOpenAccount,
}) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeProductId, setActiveProductId] = useState("");
  const [activeProduct, setActiveProduct] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getCategories()
      .then((items) => {
        if (active) {
          setCategories(items);
          setCategoryError("");
        }
      })
      .catch((requestError) => {
        if (active) setCategoryError(requestError.message);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setLoading(true);
      setError("");
      getProducts(
        {
          search: query.trim(),
          categoryId,
          sort: sortBy,
          limit: 100,
          offset: 0,
        },
        { signal: controller.signal },
      )
        .then((response) => {
          setProducts(response.items);
          setTotalProducts(response.total);
        })
        .catch((requestError) => {
          if (requestError.name !== "AbortError") {
            setProducts([]);
            setTotalProducts(0);
            setError(requestError.message);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, categoryId, sortBy, refreshKey]);

  useEffect(() => {
    if (!activeProductId) return undefined;
    let active = true;
    setDetailLoading(true);
    setDetailError("");
    setActiveProduct(null);
    getProduct(activeProductId)
      .then((product) => {
        if (active) {
          setActiveProduct(product);
          setSelectedVariantId(product.variants?.[0]?.id || "");
        }
      })
      .catch((requestError) => {
        if (active) setDetailError(requestError.message);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeProductId]);

  const selectedVariant = useMemo(
    () =>
      activeProduct?.variants?.find(
        (variant) => variant.id === selectedVariantId,
      ) || null,
    [activeProduct, selectedVariantId],
  );
  const activePrice = activeProduct
    ? Number(selectedVariant?.price_override ?? activeProduct.price)
    : 0;
  const activeStock = activeProduct
    ? selectedVariant?.stock_qty ?? activeProduct.stock_qty
    : 0;
  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const displayCount =
    typeof externalCartCount === "number"
      ? Math.max(externalCartCount, totalItems)
      : totalItems;
  const cartSubtotal = cart.reduce(
    (sum, item) => sum + item.price * item.qty,
    0,
  );

  function openProduct(product) {
    setActiveImgIdx(0);
    setSelectedVariantId("");
    setActiveProductId(product.id);
  }

  function closeProduct() {
    setActiveProductId("");
    setActiveProduct(null);
    setDetailError("");
  }

  function addItem(product, variant, qty = 1, buyNow = false) {
    const stock = variant?.stock_qty ?? product.stock_qty;
    if (stock <= 0) return;

    const price = Number(variant?.price_override ?? product.price);
    const variantId = variant?.id ?? null;
    const label = variant ? variantLabel(variant) : "";
    const cartItem = {
      product,
      product_id: product.id,
      variant_id: variantId,
      name: product.name,
      price,
      stock,
      stock_qty: stock,
      variant: label,
      qty: Math.min(stock, qty),
    };

    setCart((previous) => {
      const index = previous.findIndex(
        (item) =>
          item.product_id === product.id && item.variant_id === variantId,
      );
      if (index < 0) return [...previous, cartItem];
      return previous.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, qty: Math.min(stock, item.qty + qty) }
          : item,
      );
    });

    const callbackPayload = {
      ...cartItem,
      product,
      variant,
    };
    if (buyNow) {
      onBuyNow?.(callbackPayload);
      closeProduct();
      setCartOpen(true);
    } else {
      onAddToCart?.(callbackPayload);
    }
  }

  function updateQty(productId, variantId, delta) {
    setCart((previous) =>
      previous
        .map((item) =>
          item.product_id === productId && item.variant_id === variantId
            ? {
                ...item,
                qty: Math.min(item.stock, item.qty + delta),
              }
            : item,
        )
        .filter((item) => item.qty > 0),
    );
  }

  const noActiveProducts =
    !loading &&
    !error &&
    totalProducts === 0 &&
    !query.trim() &&
    !categoryId;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-30 bg-[#131921] text-white shadow">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setCategoryId("");
              setQuery("");
              closeProduct();
            }}
            className="flex items-baseline gap-1 text-left"
          >
            <span className="text-xl font-extrabold tracking-tight text-amber-400">
              ShopKart
            </span>
            <span className="text-[11px] italic text-slate-300">.in</span>
          </button>

          <div className="flex min-w-[220px] flex-1 overflow-hidden rounded-lg bg-white">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="w-full px-3.5 py-2 text-sm text-slate-900 outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="px-2.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
              >
                Clear
              </button>
            )}
            <span className="flex items-center bg-amber-400 px-4 text-xs font-bold text-slate-950">
              Search
            </span>
          </div>

          <button
            type="button"
            onClick={() => (onOpenAccount ? onOpenAccount() : null)}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold hover:border-amber-400"
          >
            Account
          </button>

          <button
            type="button"
            onClick={() => {
              setCartOpen(true);
              onOpenCart?.();
            }}
            className="flex items-center gap-2 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            <span>Cart</span>
            <span className="rounded-full bg-slate-950 px-2 py-0.5 text-white">
              {displayCount}
            </span>
          </button>
        </div>

        <nav className="bg-[#232f3e]" aria-label="Product categories">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setCategoryId("");
                closeProduct();
              }}
              aria-pressed={!categoryId}
              className={`whitespace-nowrap rounded-full px-3 py-1 font-medium transition ${
                !categoryId
                  ? "bg-amber-400 font-semibold text-slate-950"
                  : "text-slate-200 hover:bg-slate-700"
              }`}
            >
              All
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => {
                  setCategoryId(category.id);
                  closeProduct();
                }}
                aria-pressed={categoryId === category.id}
                className={`whitespace-nowrap rounded-full px-3 py-1 font-medium transition ${
                  categoryId === category.id
                    ? "bg-amber-400 font-semibold text-slate-950"
                    : "text-slate-200 hover:bg-slate-700"
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {!activeProductId ? (
          <>
            <section className="mb-6 flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-6 text-white md:flex-row md:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  ShopKart.in Catalog
                </p>
                <h1 className="mt-1 text-2xl font-bold md:text-3xl">
                  Shop products
                </h1>
                <p className="mt-1 text-sm text-slate-300">
                  {loading
                    ? "Loading products..."
                    : `Showing ${products.length} of ${totalProducts} products.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  className="text-xs text-slate-300"
                  htmlFor="sortSelect"
                >
                  Sort:
                </label>
                <select
                  id="sortSelect"
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value)}
                  className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
                >
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </section>

            {categoryError && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Categories could not be loaded: {categoryError}
              </div>
            )}

            {error ? (
              <section
                role="alert"
                className="rounded-xl border border-rose-200 bg-white p-8 text-center"
              >
                <p className="text-sm text-rose-700">
                  Products could not be loaded: {error}
                </p>
                <button
                  type="button"
                  onClick={() => setRefreshKey((key) => key + 1)}
                  className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Retry
                </button>
              </section>
            ) : loading ? (
              <div
                role="status"
                className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500"
              >
                Loading products...
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                {noActiveProducts
                  ? "No products available yet"
                  : "No products match your current filters."}
              </div>
            ) : (
              <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {products.map((product) => {
                  const image = imageUrl(product);
                  const stock = product.stock_qty;
                  return (
                    <article
                      key={product.id}
                      className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <button
                        type="button"
                        onClick={() => openProduct(product)}
                        aria-label={`View ${product.name}`}
                        className="aspect-square w-full overflow-hidden rounded-xl bg-slate-100"
                      >
                        {image ? (
                          <img
                            src={image}
                            alt={product.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-300 hover:scale-105"
                          />
                        ) : (
                          <EmptyImage className="h-full w-full" />
                        )}
                      </button>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          {product.category_name || "Uncategorized"}
                        </span>
                        <StockPill
                          qty={stock}
                          threshold={product.min_stock_threshold}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => openProduct(product)}
                        className="mt-1 line-clamp-2 text-left text-sm font-bold text-slate-900 hover:text-blue-700"
                      >
                        {product.name}
                      </button>

                      <div className="mt-2.5">
                        <span className="text-lg font-extrabold text-slate-900">
                          ₹{money(product.price)}
                        </span>
                      </div>

                      <div className="mt-auto flex gap-2 pt-3">
                        <button
                          type="button"
                          disabled={stock <= 0}
                          onClick={() => addItem(product, null)}
                          className="flex-1 rounded-lg bg-amber-400 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                        >
                          Add to Cart
                        </button>
                        <button
                          type="button"
                          onClick={() => openProduct(product)}
                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          View
                        </button>
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        ) : detailLoading ? (
          <div
            role="status"
            className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500"
          >
            Loading product details...
          </div>
        ) : detailError ? (
          <section
            role="alert"
            className="rounded-xl border border-rose-200 bg-white p-8 text-center"
          >
            <p className="text-sm text-rose-700">
              Product details could not be loaded: {detailError}
            </p>
            <button
              type="button"
              onClick={() => setActiveProductId("")}
              className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
            >
              Back to Results
            </button>
          </section>
        ) : activeProduct ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <button
              type="button"
              onClick={closeProduct}
              className="mb-5 text-sm font-semibold text-blue-700 hover:underline"
            >
              ← Back to Results
            </button>

            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  {imageUrl(activeProduct, activeImgIdx) ? (
                    <img
                      src={imageUrl(activeProduct, activeImgIdx)}
                      alt={
                        activeProduct.images?.[activeImgIdx]?.alt_text ||
                        activeProduct.name
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <EmptyImage className="h-full w-full" />
                  )}
                </div>
                {activeProduct.images?.length > 1 && (
                  <div className="mt-3 flex gap-2">
                    {activeProduct.images.map((image, index) => (
                      <button
                        key={image.id}
                        type="button"
                        onClick={() => setActiveImgIdx(index)}
                        aria-label={`View image ${index + 1}`}
                        className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${
                          activeImgIdx === index
                            ? "border-slate-900"
                            : "border-slate-200"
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
                )}
              </div>

              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    {activeProduct.category_name || "Uncategorized"}
                  </span>
                  <StockPill
                    qty={activeStock}
                    threshold={activeProduct.min_stock_threshold}
                  />
                </div>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">
                  {activeProduct.name}
                </h2>
                <p className="mt-2 text-2xl font-extrabold">
                  ₹{money(activePrice)}
                </p>
                <p className="mt-4 whitespace-pre-wrap text-sm text-slate-600">
                  {activeProduct.description}
                </p>

                {activeProduct.variants?.length > 0 && (
                  <div className="mt-5">
                    <p className="text-xs font-bold uppercase text-slate-500">
                      Variant
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {activeProduct.variants.map((variant) => (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedVariantId(variant.id)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                            selectedVariantId === variant.id
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-300 text-slate-700"
                          }`}
                        >
                          {variantLabel(variant)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    disabled={activeStock <= 0}
                    onClick={() =>
                      addItem(activeProduct, selectedVariant, 1, false)
                    }
                    className="flex-1 rounded-lg bg-amber-400 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    Add to Cart
                  </button>
                  <button
                    type="button"
                    disabled={activeStock <= 0}
                    onClick={() =>
                      addItem(activeProduct, selectedVariant, 1, true)
                    }
                    className="flex-1 rounded-lg bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    Buy Now
                  </button>
                </div>

                <p className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">
                  SKU: {selectedVariant?.sku || activeProduct.sku} · Stock:{" "}
                  {activeStock} units · Product ID: {activeProduct.id}
                </p>
              </div>
            </div>
          </section>
        ) : null}
      </main>

      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60">
          <div className="flex h-full w-full max-w-md flex-col bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-bold">
                Shopping Cart ({totalItems})
              </h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
              >
                Close
              </button>
            </div>

            <div className="my-4 flex-1 space-y-3 overflow-y-auto">
              {cart.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  Your cart is empty.
                </p>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.product_id}-${item.variant_id || "product"}`}
                    className="flex items-center gap-3 rounded-xl border p-3"
                  >
                    {imageUrl(item.product) ? (
                      <img
                        src={imageUrl(item.product)}
                        alt={item.name}
                        className="h-14 w-14 rounded-lg bg-slate-100 object-cover"
                      />
                    ) : (
                      <EmptyImage className="h-14 w-14 rounded-lg" />
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{item.name}</p>
                      {item.variant && (
                        <p className="text-xs text-slate-500">{item.variant}</p>
                      )}
                      <p className="text-xs font-bold text-slate-900">
                        ₹{money(item.price * item.qty)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateQty(item.product_id, item.variant_id, -1)
                        }
                        className="h-7 w-7 rounded border text-sm font-bold"
                        aria-label={`Remove one ${item.name}`}
                      >
                        −
                      </button>
                      <span className="w-5 text-center text-xs font-bold">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        disabled={item.qty >= item.stock}
                        onClick={() =>
                          updateQty(item.product_id, item.variant_id, 1)
                        }
                        className="h-7 w-7 rounded border text-sm font-bold disabled:opacity-40"
                        aria-label={`Add one ${item.name}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center justify-between text-sm font-bold">
                <span>Subtotal</span>
                <span>₹{money(cartSubtotal)}</span>
              </div>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => {
                  alert(
                    `Order placed for ₹${money(cartSubtotal)} (demo)`,
                  );
                  setCart([]);
                  setCartOpen(false);
                }}
                className="mt-3 w-full rounded-lg bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:bg-slate-300"
              >
                Proceed to Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
