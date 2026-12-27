import React, { useMemo, useState } from "react";

const svgThumb = (label, bg, accent) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
      <rect width="600" height="600" rx="28" fill="${bg}"/>
      <circle cx="300" cy="255" r="135" fill="${accent}" opacity="0.18"/>
      <rect x="185" y="150" width="230" height="210" rx="24" fill="#ffffff" stroke="${accent}" stroke-width="8"/>
      <circle cx="300" cy="255" r="52" fill="${accent}"/>
      <text x="300" y="445" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" font-weight="700" fill="#0f172a">${label}</text>
      <text x="300" y="492" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" fill="#475569">Verified Stock</text>
    </svg>`
  )}`;

const FALLBACK_IMG = svgThumb("StoreItem", "#f1f5f9", "#2563eb");

const PRODUCTS = [
  {
    id: "p1",
    name: "Noise-Cancelling Wireless Headphones",
    category: "Electronics",
    price: 2499,
    mrp: 4999,
    rating: 4.4,
    reviews: 1842,
    stock_quantity: 18,
    min_stock_threshold: 5,
    sku: "EL-AUD-101",
    variants: ["Matte Black", "Arctic Silver", "Midnight Blue"],
    description: "40-hour battery life, low-latency mode, and plush memory-foam earcups.",
    images: [
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Headphones", "#eff6ff", "#2563eb"),
  },
  {
    id: "p2",
    name: "Mechanical Gaming Keyboard (RGB)",
    category: "Electronics",
    price: 1899,
    mrp: 3299,
    rating: 4.6,
    reviews: 930,
    stock_quantity: 4,
    min_stock_threshold: 5,
    sku: "EL-KEY-204",
    variants: ["Red Switch", "Blue Switch"],
    description: "Compact 75% layout with hot-swappable switches and braided USB-C cable.",
    images: [
      "https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Keyboard", "#f0fdf4", "#16a34a"),
  },
  {
    id: "p3",
    name: "Smart Fitness Watch (AMOLED)",
    category: "Electronics",
    price: 2999,
    mrp: 5999,
    rating: 4.5,
    reviews: 2740,
    stock_quantity: 15,
    min_stock_threshold: 5,
    sku: "EL-WTC-118",
    variants: ["Obsidian Black", "Sage Green", "Silver"],
    description: "1.43-inch AMOLED display, Bluetooth calling, SpO2 monitor, and 10-day battery.",
    images: [
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Smartwatch", "#eff6ff", "#1d4ed8"),
  },
  {
    id: "p4",
    name: "Portable Bluetooth Speaker 20W",
    category: "Electronics",
    price: 1799,
    mrp: 3499,
    rating: 4.3,
    reviews: 1520,
    stock_quantity: 22,
    min_stock_threshold: 6,
    sku: "EL-SPK-221",
    variants: ["Charcoal", "Teal", "Red"],
    description: "Deep bass, IPX7 waterproof rating, and TWS stereo pairing for outdoors.",
    images: [
      "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1589003077984-894e133dabab?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Speaker", "#f0f9ff", "#0284c7"),
  },
  {
    id: "p5",
    name: "Stainless Steel Insulated Flask 1L",
    category: "Home & Kitchen",
    price: 699,
    mrp: 1299,
    rating: 4.3,
    reviews: 2410,
    stock_quantity: 32,
    min_stock_threshold: 8,
    sku: "HK-FLK-309",
    variants: ["1L Matte Black", "750ml Steel"],
    description: "Keeps beverages hot for 18 hours or chilled for 24 hours with leak-proof lid.",
    images: [
      "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1523362628745-0c100150b504?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Flask 1L", "#fff7ed", "#ea580c"),
  },
  {
    id: "p6",
    name: "Ergonomic Mesh Office Chair",
    category: "Home & Kitchen",
    price: 6499,
    mrp: 10999,
    rating: 4.5,
    reviews: 512,
    stock_quantity: 0,
    min_stock_threshold: 3,
    sku: "HK-CHR-412",
    variants: ["Charcoal", "Graphite"],
    description: "Adjustable lumbar support, 3D armrests, and breathable high-density mesh.",
    images: [
      "https://images.unsplash.com/photo-1505843490538-5133c6c7d0e1?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1580480055273-228ff5388ef8?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Desk Chair", "#faf5ff", "#7c3aed"),
  },
  {
    id: "p7",
    name: "LED Desk Lamp with USB Charging",
    category: "Home & Kitchen",
    price: 949,
    mrp: 1799,
    rating: 4.4,
    reviews: 865,
    stock_quantity: 14,
    min_stock_threshold: 4,
    sku: "HK-LMP-455",
    variants: ["Warm White", "Cool Daylight"],
    description: "3 color modes, touch dimmer, flexible gooseneck, and eye-care diffuser.",
    images: [
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Desk Lamp", "#fefce8", "#ca8a04"),
  },
  {
    id: "p8",
    name: "Everyday Running Sneakers",
    category: "Fashion",
    price: 1599,
    mrp: 2999,
    rating: 4.2,
    reviews: 1205,
    stock_quantity: 12,
    min_stock_threshold: 5,
    sku: "FA-SHO-505",
    variants: ["IND 8", "IND 9", "IND 10"],
    description: "Lightweight EVA midsole with breathable knit upper for daily commutes.",
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Sneakers", "#fef2f2", "#dc2626"),
  },
  {
    id: "p9",
    name: "Classic Aviator Polarized Sunglasses",
    category: "Fashion",
    price: 799,
    mrp: 1599,
    rating: 4.1,
    reviews: 640,
    stock_quantity: 19,
    min_stock_threshold: 5,
    sku: "FA-SUN-512",
    variants: ["Gold / Green", "Black / Smoke"],
    description: "UV400 polarized lenses with lightweight stainless steel frame and hard case.",
    images: [
      "https://images.unsplash.com/photo-1572635196237-14b3f281503f?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Sunglasses", "#f8fafc", "#334155"),
  },
  {
    id: "p10",
    name: "Water-Resistant Laptop Backpack 28L",
    category: "Accessories",
    price: 1299,
    mrp: 2499,
    rating: 4.5,
    reviews: 1980,
    stock_quantity: 9,
    min_stock_threshold: 4,
    sku: "AC-BAG-615",
    variants: ["Slate Grey", "Navy Blue", "Black"],
    description: "Padded 15.6-inch laptop compartment, hidden anti-theft pocket, and trolley strap.",
    images: [
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Backpack", "#f1f5f9", "#475569"),
  },
  {
    id: "p11",
    name: "USB-C 65W GaN Fast Charger",
    category: "Accessories",
    price: 1199,
    mrp: 2199,
    rating: 4.7,
    reviews: 3190,
    stock_quantity: 25,
    min_stock_threshold: 6,
    sku: "AC-CHG-601",
    variants: ["Single Port", "Dual USB-C + A"],
    description: "Charges laptops and phones together with smart thermal protection.",
    images: [
      "https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("65W Charger", "#f0f9ff", "#0284c7"),
  },
  {
    id: "p12",
    name: "Arabica Roasted Coffee Beans 500g",
    category: "Groceries",
    price: 549,
    mrp: 799,
    rating: 4.6,
    reviews: 1120,
    stock_quantity: 40,
    min_stock_threshold: 10,
    sku: "GR-COF-702",
    variants: ["Medium Roast", "Dark Roast"],
    description: "Single-estate Chikmagalur beans freshly roasted with notes of cocoa and hazelnut.",
    images: [
      "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=800&q=80",
    ],
    fallback: svgThumb("Coffee 500g", "#fef3c7", "#92400e"),
  },
];

const CATEGORIES = ["All", "Electronics", "Home & Kitchen", "Fashion", "Accessories", "Groceries"];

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

export default function StorefrontApp({
  cartCount: externalCartCount,
  onAddToCart,
  onBuyNow,
  onOpenCart,
  onOpenAccount,
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sortBy, setSortBy] = useState("featured");
  const [activeProduct, setActiveProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState("");
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = PRODUCTS.filter((p) => {
      const catOk = category === "All" || p.category === category;
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (sortBy === "low") return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "high") return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === "rating") return [...list].sort((a, b) => b.rating - a.rating);
    return list;
  }, [query, category, sortBy]);

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const displayCount =
    typeof externalCartCount === "number"
      ? Math.max(externalCartCount, totalItems)
      : totalItems;
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.qty, 0);

  function openProduct(product) {
    setActiveProduct(product);
    setSelectedVariant(product.variants?.[0] || "Standard");
    setActiveImgIdx(0);
  }

  function addItem(product, variant, qty = 1, buyNow = false) {
    if (product.stock_quantity <= 0) return;
    setCart((prev) => {
      const idx = prev.findIndex(
        (x) => x.product.id === product.id && x.variant === variant
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          ...copy[idx],
          qty: Math.min(product.stock_quantity, copy[idx].qty + qty),
        };
        return copy;
      }
      return [...prev, { product, variant, qty: Math.min(product.stock_quantity, qty) }];
    });

    if (buyNow) {
      onBuyNow?.({ product, variant, qty });
      setActiveProduct(null);
      setCartOpen(true);
    } else {
      onAddToCart?.({ product, variant, qty });
    }
  }

  function updateQty(id, variant, delta) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === id && item.variant === variant
            ? { ...item, qty: item.qty + delta }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Marketplace Header */}
      <header className="sticky top-0 z-30 bg-[#131921] text-white shadow">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              setCategory("All");
              setQuery("");
              setActiveProduct(null);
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
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search electronics, chairs, chargers, coffee, SKU..."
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
            <div className="flex items-center bg-amber-400 px-4 text-xs font-bold text-slate-950">
              Search
            </div>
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

        {/* Category Strip */}
        <nav className="bg-[#232f3e]">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 text-xs">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setActiveProduct(null);
                }}
                className={`whitespace-nowrap rounded-full px-3 py-1 font-medium transition ${
                  category === cat
                    ? "bg-amber-400 font-semibold text-slate-950"
                    : "text-slate-200 hover:bg-slate-700"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        {!activeProduct ? (
          <>
            {/* Promo Banner */}
            <section className="mb-6 flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-6 text-white md:flex-row md:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  End-of-Year Deals · Free Delivery on ₹999+
                </p>
                <h1 className="mt-1 text-2xl font-bold md:text-3xl">
                  Big Savings on Tech, Home &amp; Everyday Essentials
                </h1>
                <p className="mt-1 text-sm text-slate-300">
                  Showing {filteredProducts.length} of {PRODUCTS.length} verified products.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs text-slate-300" htmlFor="sortSelect">
                  Sort:
                </label>
                <select
                  id="sortSelect"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
                >
                  <option value="featured">Featured</option>
                  <option value="low">Price: Low to High</option>
                  <option value="high">Price: High to Low</option>
                  <option value="rating">Top Rated</option>
                </select>
              </div>
            </section>

            {/* Product Grid */}
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {filteredProducts.map((product) => {
                const discount = Math.round(
                  ((product.mrp - product.price) / product.mrp) * 100
                );
                return (
                  <article
                    key={product.id}
                    className="flex flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <button
                      type="button"
                      onClick={() => openProduct(product)}
                      className="aspect-square w-full overflow-hidden rounded-xl bg-slate-100"
                    >
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-300 hover:scale-105"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = product.fallback || FALLBACK_IMG;
                        }}
                      />
                    </button>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        {product.category}
                      </span>
                      <StockPill
                        qty={product.stock_quantity}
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

                    <div className="mt-1.5 flex items-center gap-2 text-xs">
                      <span className="rounded bg-emerald-600 px-1.5 py-0.5 font-bold text-white">
                        {product.rating} ★
                      </span>
                      <span className="text-slate-500">
                        ({product.reviews.toLocaleString("en-IN")})
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-baseline gap-2">
                      <span className="text-lg font-extrabold text-slate-900">
                        ₹{product.price.toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-slate-400 line-through">
                        ₹{product.mrp.toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs font-bold text-emerald-700">
                        {discount}% off
                      </span>
                    </div>

                    <div className="mt-auto flex gap-2 pt-3">
                      <button
                        type="button"
                        disabled={product.stock_quantity <= 0}
                        onClick={() =>
                          addItem(product, product.variants[0] || "Standard", 1, false)
                        }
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
          </>
        ) : (
          /* Product Detail View */
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveProduct(null)}
              className="mb-5 text-sm font-semibold text-blue-700 hover:underline"
            >
              ← Back to Results
            </button>

            <div className="grid gap-8 md:grid-cols-2">
              <div>
                <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                  <img
                    src={activeProduct.images[activeImgIdx] || activeProduct.fallback || FALLBACK_IMG}
                    alt={activeProduct.name}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = activeProduct.fallback || FALLBACK_IMG;
                    }}
                  />
                </div>
                <div className="mt-3 flex gap-2">
                  {activeProduct.images.map((img, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveImgIdx(i)}
                      className={`h-16 w-16 overflow-hidden rounded-lg border-2 ${
                        activeImgIdx === i ? "border-slate-900" : "border-slate-200"
                      }`}
                    >
                      <img
                        src={img}
                        alt=""
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = activeProduct.fallback || FALLBACK_IMG;
                        }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    {activeProduct.category}
                  </span>
                  <StockPill
                    qty={activeProduct.stock_quantity}
                    threshold={activeProduct.min_stock_threshold}
                  />
                </div>
                <h2 className="mt-2 text-2xl font-bold text-slate-900">
                  {activeProduct.name}
                </h2>
                <div className="mt-2 flex items-baseline gap-3">
                  <span className="text-2xl font-extrabold">
                    ₹{activeProduct.price.toLocaleString("en-IN")}
                  </span>
                  <span className="text-sm text-slate-400 line-through">
                    ₹{activeProduct.mrp.toLocaleString("en-IN")}
                  </span>
                </div>
                <p className="mt-4 text-sm text-slate-600">
                  {activeProduct.description}
                </p>

                <div className="mt-5">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Variant
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeProduct.variants.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setSelectedVariant(v)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          selectedVariant === v
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-300 text-slate-700"
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 flex gap-3">
                  <button
                    type="button"
                    disabled={activeProduct.stock_quantity <= 0}
                    onClick={() => addItem(activeProduct, selectedVariant, 1, false)}
                    className="flex-1 rounded-lg bg-amber-400 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    Add to Cart
                  </button>
                  <button
                    type="button"
                    disabled={activeProduct.stock_quantity <= 0}
                    onClick={() => addItem(activeProduct, selectedVariant, 1, true)}
                    className="flex-1 rounded-lg bg-slate-900 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    Buy Now
                  </button>
                </div>

                <p className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">
                  SKU: {activeProduct.sku} · Stock: {activeProduct.stock_quantity} units
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Slide-over Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60">
          <div className="flex h-full w-full max-w-md flex-col bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-bold">Shopping Cart ({totalItems})</h3>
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
                  Your cart is empty. Add any item to test checkout.
                </p>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.product.id}-${item.variant}`}
                    className="flex items-center gap-3 rounded-xl border p-3"
                  >
                    <img
                      src={item.product.images[0]}
                      alt={item.product.name}
                      className="h-14 w-14 rounded-lg bg-slate-100 object-cover"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = item.product.fallback || FALLBACK_IMG;
                      }}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{item.product.name}</p>
                      <p className="text-xs text-slate-500">{item.variant}</p>
                      <p className="text-xs font-bold text-slate-900">
                        ₹{(item.product.price * item.qty).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(item.product.id, item.variant, -1)}
                        className="h-7 w-7 rounded border text-sm font-bold"
                      >
                        −
                      </button>
                      <span className="w-5 text-center text-xs font-bold">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.product.id, item.variant, 1)}
                        className="h-7 w-7 rounded border text-sm font-bold"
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
                <span>₹{cartSubtotal.toLocaleString("en-IN")}</span>
              </div>
              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => {
                  alert(`Order placed for ₹${cartSubtotal.toLocaleString("en-IN")} (demo)`);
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