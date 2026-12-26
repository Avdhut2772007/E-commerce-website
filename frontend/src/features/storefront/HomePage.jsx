import React from "react";

export default function HomePage({ onShopNow, onPickCategory }) {
  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <section className="rounded-2xl bg-slate-900 p-8 text-white md:p-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
          Live Storefront
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
          Everyday Essentials, Live Stock
        </h1>
        <p className="mt-3 max-w-xl text-sm text-slate-300">
          Browse fresh groceries and electronics with real-time availability, quick variants, and seamless checkout.
        </p>
        <button
          type="button"
          onClick={onShopNow}
          className="mt-6 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
        >
          Shop All Products
        </button>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {["Grocery", "Electronics"].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => onPickCategory?.(cat)}
            className="rounded-xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-slate-900"
          >
            <div className="text-lg font-semibold text-slate-900">{cat}</div>
            <div className="mt-1 text-sm text-slate-500">
              Explore available {cat.toLowerCase()} items
            </div>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 text-center text-sm font-medium text-slate-700 sm:grid-cols-3">
        <div>Fast Dispatch</div>
        <div>Live Stock Availability</div>
        <div>Verified Quality</div>
      </section>
    </main>
  );
}