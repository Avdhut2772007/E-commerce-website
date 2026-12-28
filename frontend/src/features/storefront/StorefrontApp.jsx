import React, { useEffect, useMemo, useState } from "react";
import CustomerAccount from "./CustomerAccount";
import {
  createCustomerAddress,
  createCustomerOrder,
  getCustomerAddresses,
  getCustomerMe,
  getCategories,
  getProduct,
  getProducts,
  validateCustomerPromo,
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
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountInitialTab, setAccountInitialTab] = useState("account");
  const [customer, setCustomer] = useState(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [promoResult, setPromoResult] = useState(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [addressQuickAdd, setAddressQuickAdd] = useState(false);
  const [quickAddress, setQuickAddress] = useState({
    label: "Home",
    recipient_name: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    postal_code: "",
    country: "India",
    is_default: true,
  });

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
    let active = true;
    getCustomerMe()
      .then((profile) => {
        if (active) setCustomer(profile);
      })
      .catch((requestError) => {
        if (active && requestError.status === 401) setCustomer(null);
      });
    return () => {
      active = false;
    };
  }, []);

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
  const displayCount = totalItems;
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

  function removeCartItem(productId, variantId) {
    setCart((previous) =>
      previous.filter(
        (item) =>
          item.product_id !== productId ||
          item.variant_id !== variantId,
      ),
    );
  }

  function openAccount(initialTab = "account") {
    setAccountInitialTab(initialTab);
    setAccountOpen(true);
  }

  function cartLines() {
    return cart.map((item) => ({
      product_id: item.product_id,
      variant_id: item.variant_id,
      quantity: item.qty,
    }));
  }

  async function startCheckout() {
    if (cart.length === 0) return;
    setCheckoutError("");
    setOrderConfirmation(null);
    try {
      const profile = await getCustomerMe();
      setCustomer(profile);
      const addressItems = await getCustomerAddresses();
      setAddresses(addressItems);
      const defaultAddress =
        addressItems.find((address) => address.is_default) ||
        addressItems[0] ||
        null;
      setSelectedAddressId(defaultAddress?.id || "");
      setCheckoutOpen(true);
      setAddressQuickAdd(addressItems.length === 0);
    } catch (requestError) {
      if (requestError.status === 401) {
        setCustomer(null);
        setAccountInitialTab("account");
        setAccountOpen(true);
        setCartOpen(false);
        return;
      }
      setCheckoutError(requestError.message);
    }
  }

  async function saveQuickAddress(event) {
    event.preventDefault();
    setCheckoutBusy(true);
    setCheckoutError("");
    try {
      const address = await createCustomerAddress(quickAddress);
      const addressItems = await getCustomerAddresses();
      setAddresses(addressItems);
      setSelectedAddressId(address.id);
      setAddressQuickAdd(false);
    } catch (requestError) {
      setCheckoutError(requestError.message);
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function applyPromo() {
    if (!promoCode.trim()) {
      setPromoResult(null);
      setCheckoutError("Enter a promo code.");
      return;
    }
    setCheckoutBusy(true);
    setCheckoutError("");
    try {
      const result = await validateCustomerPromo({
        code: promoCode,
        items: cartLines(),
      });
      setPromoResult(result);
      if (!result.valid) setCheckoutError(result.message);
    } catch (requestError) {
      setPromoResult(null);
      setCheckoutError(requestError.message);
    } finally {
      setCheckoutBusy(false);
    }
  }

  async function placeOrder() {
    if (!selectedAddressId) {
      setCheckoutError("Select or add a shipping address.");
      return;
    }
    setCheckoutBusy(true);
    setCheckoutError("");
    setOrderConfirmation(null);
    try {
      const order = await createCustomerOrder({
        shipping_address_id: selectedAddressId,
        items: cartLines(),
        promo_code:
          promoResult?.valid && promoCode.trim()
            ? promoCode.trim()
            : null,
      });
      setCart([]);
      setCheckoutOpen(false);
      setCartOpen(false);
      setPromoCode("");
      setPromoResult(null);
      setOrderConfirmation(order);
    } catch (requestError) {
      setCheckoutError(requestError.message);
      if (requestError.status === 401) {
        setCustomer(null);
        setAccountInitialTab("account");
        setAccountOpen(true);
        setCheckoutOpen(false);
      }
    } finally {
      setCheckoutBusy(false);
    }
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
            onClick={() => openAccount("account")}
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold hover:border-amber-400"
          >
            {customer ? "Account" : "Login / Account"}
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
              {checkoutOpen ? (
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold">Checkout · Demo/COD</h4>
                    <button type="button" onClick={() => setCheckoutOpen(false)} className="text-xs font-semibold text-blue-700">
                      Back to cart
                    </button>
                  </div>
                  {checkoutError && (
                    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                      {checkoutError}
                    </div>
                  )}
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase text-slate-500">Shipping address</p>
                    {addresses.length === 0 && !addressQuickAdd && (
                      <button type="button" onClick={() => setAddressQuickAdd(true)} className="rounded-lg border px-3 py-2 text-xs font-semibold">
                        Add shipping address
                      </button>
                    )}
                    {addresses.map((address) => (
                      <label key={address.id} className={`block cursor-pointer rounded-xl border p-3 text-sm ${selectedAddressId === address.id ? "border-slate-900 bg-slate-50" : ""}`}>
                        <div className="flex gap-2">
                          <input type="radio" name="shipping-address" checked={selectedAddressId === address.id} onChange={() => setSelectedAddressId(address.id)} />
                          <div>
                            <p className="font-semibold">{address.label}{address.is_default ? " · Default" : ""}</p>
                            <p>{address.recipient_name} · {address.phone}</p>
                            <p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}</p>
                            <p>{address.city}, {address.state} {address.postal_code}</p>
                          </div>
                        </div>
                      </label>
                    ))}
                    {addressQuickAdd && (
                      <form onSubmit={saveQuickAddress} className="space-y-2 rounded-xl border p-3">
                        <input className="w-full rounded-lg border px-3 py-2 text-sm" value={quickAddress.recipient_name} onChange={(event) => setQuickAddress({ ...quickAddress, recipient_name: event.target.value })} placeholder="Recipient name" required />
                        <input className="w-full rounded-lg border px-3 py-2 text-sm" value={quickAddress.phone} onChange={(event) => setQuickAddress({ ...quickAddress, phone: event.target.value })} placeholder="Phone" required />
                        <input className="w-full rounded-lg border px-3 py-2 text-sm" value={quickAddress.line1} onChange={(event) => setQuickAddress({ ...quickAddress, line1: event.target.value })} placeholder="Address line 1" required />
                        <input className="w-full rounded-lg border px-3 py-2 text-sm" value={quickAddress.line2} onChange={(event) => setQuickAddress({ ...quickAddress, line2: event.target.value })} placeholder="Address line 2 (optional)" />
                        <div className="grid grid-cols-2 gap-2">
                          <input className="rounded-lg border px-3 py-2 text-sm" value={quickAddress.city} onChange={(event) => setQuickAddress({ ...quickAddress, city: event.target.value })} placeholder="City" required />
                          <input className="rounded-lg border px-3 py-2 text-sm" value={quickAddress.state} onChange={(event) => setQuickAddress({ ...quickAddress, state: event.target.value })} placeholder="State" required />
                          <input className="rounded-lg border px-3 py-2 text-sm" value={quickAddress.postal_code} onChange={(event) => setQuickAddress({ ...quickAddress, postal_code: event.target.value })} placeholder="Postal code" required />
                          <input className="rounded-lg border px-3 py-2 text-sm" value={quickAddress.country} onChange={(event) => setQuickAddress({ ...quickAddress, country: event.target.value })} placeholder="Country" required />
                        </div>
                        <button type="submit" disabled={checkoutBusy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                          Save address
                        </button>
                      </form>
                    )}
                  </div>
                  <div className="space-y-2 border-t pt-4">
                    <p className="text-xs font-bold uppercase text-slate-500">Promo code</p>
                    <div className="flex gap-2">
                      <input value={promoCode} onChange={(event) => { setPromoCode(event.target.value); setPromoResult(null); }} className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm uppercase" placeholder="Promo code" />
                      <button type="button" onClick={applyPromo} disabled={checkoutBusy} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50">Apply</button>
                    </div>
                    {promoResult?.valid && <p className="text-xs font-semibold text-emerald-700">Valid: ₹{money(promoResult.discount_amount)} discount</p>}
                  </div>
                  <div className="space-y-1 border-t pt-4 text-sm">
                    <div className="flex justify-between"><span>Subtotal</span><span>₹{money(promoResult?.subtotal ?? cartSubtotal)}</span></div>
                    <div className="flex justify-between"><span>Discount</span><span>₹{money(promoResult?.valid ? promoResult.discount_amount : 0)}</span></div>
                    <div className="flex justify-between"><span>Shipping</span><span>₹0.00</span></div>
                    <div className="flex justify-between font-bold"><span>COD total</span><span>₹{money(promoResult?.valid ? Number(promoResult.subtotal) - Number(promoResult.discount_amount) : cartSubtotal)}</span></div>
                  </div>
                </section>
              ) : cart.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">Your cart is empty.</p>
              ) : (
                cart.map((item) => (
                  <div key={`${item.product_id}-${item.variant_id || "product"}`} className="flex items-center gap-3 rounded-xl border p-3">
                    {imageUrl(item.product) ? (
                      <img src={imageUrl(item.product)} alt={item.name} className="h-14 w-14 rounded-lg bg-slate-100 object-cover" />
                    ) : (
                      <EmptyImage className="h-14 w-14 rounded-lg" />
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{item.name}</p>
                      {item.variant && <p className="text-xs text-slate-500">{item.variant}</p>}
                      <p className="text-xs font-bold text-slate-900">₹{money(item.price * item.qty)}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => updateQty(item.product_id, item.variant_id, -1)} className="h-7 w-7 rounded border text-sm font-bold" aria-label={`Remove one ${item.name}`}>−</button>
                      <span className="w-5 text-center text-xs font-bold">{item.qty}</span>
                      <button type="button" disabled={item.qty >= item.stock} onClick={() => updateQty(item.product_id, item.variant_id, 1)} className="h-7 w-7 rounded border text-sm font-bold disabled:opacity-40" aria-label={`Add one ${item.name}`}>+</button>
                    </div>
                    <button type="button" onClick={() => removeCartItem(item.product_id, item.variant_id)} className="text-[11px] font-semibold text-rose-700">Remove</button>
                  </div>
                ))
              )}
            </div>

            <div className="border-t pt-4">
              {checkoutOpen ? (
                <>
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>Payment</span>
                    <span>Cash on Delivery</span>
                  </div>
                  <button
                    type="button"
                    disabled={cart.length === 0 || checkoutBusy}
                    onClick={placeOrder}
                    className="mt-3 w-full rounded-lg bg-amber-400 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:bg-slate-300"
                  >
                    {checkoutBusy ? "Placing order..." : "Place COD Order"}
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>Subtotal</span>
                    <span>₹{money(cartSubtotal)}</span>
                  </div>
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={startCheckout}
                    className="mt-3 w-full rounded-lg bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:bg-slate-300"
                  >
                    Proceed to Checkout
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <CustomerAccount
        open={accountOpen}
        initialTab={accountInitialTab}
        onClose={() => setAccountOpen(false)}
        onSessionChange={(profile) => setCustomer(profile)}
      />

      {orderConfirmation && (
        <div className="fixed bottom-5 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-bold text-emerald-900">Order placed successfully</p>
              <p className="mt-1 text-sm text-emerald-800">
                {orderConfirmation.order_number} · Status: {orderConfirmation.status}
              </p>
              <p className="mt-1 text-sm text-emerald-800">
                COD total: ₹{money(orderConfirmation.total_amount)}
              </p>
            </div>
            <button type="button" onClick={() => setOrderConfirmation(null)} className="text-xs font-bold text-emerald-900">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
