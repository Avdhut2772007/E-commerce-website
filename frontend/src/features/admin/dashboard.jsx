import React, { useEffect, useState } from "react";
import AdminLayout from "./layout";
import { apiFetch } from "./api";
import { hasPermission } from "./permissions";
import { ROLE_LABELS } from "./roles";
import { useAuth } from "./auth";

function AdminDashboard({ activePage, onNavigate, onLogout }) {
  const { user } = useAuth();
  const canReadProducts = hasPermission(user?.role, "products");
  const canReadOrders = hasPermission(user?.role, "orders");
  const [products, setProducts] = useState(null);
  const [orders, setOrders] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;

    async function loadDashboard() {
      setLoading(true);
      setError("");
      try {
        const [productData, orderData] = await Promise.all([
          canReadProducts ? apiFetch("/admin/products") : Promise.resolve(null),
          canReadOrders
            ? apiFetch("/admin/orders?limit=100&offset=0")
            : Promise.resolve(null),
        ]);
        if (current) {
          setProducts(productData);
          setOrders(orderData);
        }
      } catch (loadError) {
        if (current) {
          setError(loadError.message || "Unable to load dashboard data.");
        }
      } finally {
        if (current) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    return () => {
      current = false;
    };
  }, [canReadOrders, canReadProducts]);

  const cards = [];
  if (canReadOrders) {
    cards.push({
      title: "Total orders",
      value: orders ? orders.total : "—",
      description: "Orders recorded by the backend",
    });
    cards.push({
      title: "Processing orders",
      value: orders
        ? orders.items.filter((order) => order.status === "processing").length
        : "—",
      description: "Among the latest 100 orders",
    });
  }
  if (canReadProducts) {
    cards.push({
      title: "Products",
      value: products ? products.total : "—",
      description: "Catalog items",
    });
    cards.push({
      title: "Low-stock products",
      value: products
        ? products.items.filter(
            (product) => product.stock_qty <= product.min_stock_threshold
          ).length
        : "—",
      description: "At or below their stock threshold",
    });
  }

  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
    >
      <div>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">
              Admin Dashboard
            </h1>
            <p className="mt-2 text-slate-500">
              Welcome{user?.full_name ? `, ${user.full_name}` : ""}.
            </p>
          </div>
          {user?.role && (
            <div className="rounded-lg bg-blue-100 px-4 py-2 font-semibold text-blue-700">
              Role: {ROLE_LABELS[user.role] || user.role}
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <div key={card.title} className="rounded-xl bg-white p-6 shadow">
              <h2 className="text-sm font-medium text-slate-500">
                {card.title}
              </h2>
              <p className="mt-3 text-3xl font-bold text-slate-800">
                {loading ? "…" : card.value}
              </p>
              <p className="mt-2 text-sm text-slate-400">{card.description}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-xl bg-white p-6 shadow">
          <h2 className="text-xl font-bold text-slate-800">Sales overview</h2>
          <p className="mt-3 text-slate-500">
            No analytics endpoint is available yet; sales charts are not shown.
          </p>
        </div>
      </div>
    </AdminLayout>
  );
}

export default AdminDashboard;
