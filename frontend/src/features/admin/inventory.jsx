import React, { useCallback, useEffect, useState } from "react";
import AdminLayout from "./layout";
import { apiFetch } from "./api";
import { hasPermission } from "./permissions";
import { useAuth } from "./auth";

function AdminInventory({ activePage, onNavigate, onLogout }) {
  const { user } = useAuth();
  const canWrite = hasPermission(user?.role, "catalogWrite");
  const [products, setProducts] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/admin/products");
      setProducts(response.items);
      setDrafts(
        Object.fromEntries(
          response.items.map((product) => [
            product.id,
            {
              stock_qty: String(product.stock_qty),
              min_stock_threshold: String(product.min_stock_threshold),
            },
          ])
        )
      );
    } catch (loadError) {
      setError(loadError.message || "Unable to load inventory.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInventory();
  }, [loadInventory, refreshKey]);

  const updateDraft = (productId, field, value) => {
    setDrafts((current) => ({
      ...current,
      [productId]: { ...current[productId], [field]: value },
    }));
  };

  const saveInventory = async (event, product) => {
    event.preventDefault();
    const draft = drafts[product.id];
    setSavingId(product.id);
    setError("");
    try {
      await apiFetch(`/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          stock_qty: Number(draft.stock_qty),
          min_stock_threshold: Number(draft.min_stock_threshold),
        }),
      });
      setRefreshKey((key) => key + 1);
    } catch (saveError) {
      setError(saveError.message || "Unable to update inventory.");
    } finally {
      setSavingId(null);
    }
  };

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
              Inventory Management
            </h1>
            <p className="mt-2 text-slate-500">
              Monitor product stock and low-stock alerts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-white"
          >
            Refresh
          </button>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-slate-600">Loading inventory...</p>
        ) : products.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center text-slate-600 shadow">
            No products are available to track.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl bg-white shadow">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">SKU</th>
                  <th className="p-4">Stock quantity</th>
                  <th className="p-4">Minimum threshold</th>
                  <th className="p-4">Stock status</th>
                  {canWrite && <th className="p-4">Update</th>}
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const lowStock =
                    product.stock_qty <= product.min_stock_threshold;
                  return (
                    <tr key={product.id} className="border-t">
                      <td className="p-4 font-medium text-slate-800">
                        {product.name}
                      </td>
                      <td className="p-4 text-slate-600">{product.sku}</td>
                      <td className="p-4 text-slate-600">
                        {canWrite ? (
                          <input
                            aria-label={`${product.name} stock quantity`}
                            required
                            type="number"
                            min="0"
                            step="1"
                            value={drafts[product.id]?.stock_qty ?? ""}
                            onChange={(event) =>
                              updateDraft(
                                product.id,
                                "stock_qty",
                                event.target.value
                              )
                            }
                            className="w-24 rounded border border-slate-300 px-2 py-1"
                          />
                        ) : (
                          product.stock_qty
                        )}
                      </td>
                      <td className="p-4 text-slate-600">
                        {canWrite ? (
                          <input
                            aria-label={`${product.name} minimum stock threshold`}
                            required
                            type="number"
                            min="0"
                            step="1"
                            value={drafts[product.id]?.min_stock_threshold ?? ""}
                            onChange={(event) =>
                              updateDraft(
                                product.id,
                                "min_stock_threshold",
                                event.target.value
                              )
                            }
                            className="w-24 rounded border border-slate-300 px-2 py-1"
                          />
                        ) : (
                          product.min_stock_threshold
                        )}
                      </td>
                      <td className="p-4">
                        <span
                          className={`rounded-full px-3 py-1 text-sm ${
                            product.stock_qty === 0
                              ? "bg-red-100 text-red-700"
                              : lowStock
                                ? "bg-yellow-100 text-yellow-700"
                                : "bg-green-100 text-green-700"
                          }`}
                        >
                          {product.stock_qty === 0
                            ? "Out of stock"
                            : lowStock
                              ? "Low stock"
                              : "In stock"}
                        </span>
                      </td>
                      {canWrite && (
                        <td className="p-4">
                          <form onSubmit={(event) => saveInventory(event, product)}>
                            <button
                              type="submit"
                              disabled={savingId === product.id}
                              className="rounded bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                            >
                              {savingId === product.id ? "Saving..." : "Save"}
                            </button>
                          </form>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

export default AdminInventory;
