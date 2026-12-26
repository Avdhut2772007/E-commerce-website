import React, { useEffect, useState } from "react";

export default function Navbar({
  categories = ["All", "Grocery", "Electronics"],
  selectedCategory = "All",
  onCategoryChange,
  onSearch,
  onNavigate,
  cartCount = 0,
  onOpenCart,
  onOpenAccount,
}) {
  const [searchInput, setSearchInput] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch?.(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput, onSearch]);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={() => onNavigate?.("home")}
          className="text-lg font-bold tracking-tight text-slate-900"
        >
          FreshMart
        </button>

        <select
          value={selectedCategory}
          onChange={(e) => onCategoryChange?.(e.target.value)}
          aria-label="Category"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search products..."
          className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
        />

        <button
          type="button"
          onClick={() => onNavigate?.("plp")}
          className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Catalog
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Account
        </button>

        <button
          type="button"
          onClick={onOpenCart}
          className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Cart ({cartCount})
        </button>
      </div>
    </header>
  );
}