import React, { useCallback, useEffect, useState } from "react";
import AdminLayout from "./layout";
import { apiFetch } from "./api";
import { hasPermission } from "./permissions";
import { useAuth } from "./auth";

const emptyProduct = {
  category_id: "",
  name: "",
  slug: "",
  description: "",
  price: "",
  sku: "",
  stock_qty: "0",
  min_stock_threshold: "10",
  status: "draft",
};

function productPayload(form) {
  return {
    category_id: form.category_id || null,
    name: form.name.trim(),
    slug: form.slug.trim(),
    description: form.description,
    price: form.price,
    sku: form.sku.trim(),
    stock_qty: Number(form.stock_qty),
    min_stock_threshold: Number(form.min_stock_threshold),
    status: form.status,
  };
}

function AdminProducts({ activePage, onNavigate, onLogout }) {
  const { user } = useAuth();
  const canWrite = hasPermission(user?.role, "catalogWrite");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [modalProduct, setModalProduct] = useState(undefined);
  const [form, setForm] = useState(emptyProduct);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [productData, categoryData] = await Promise.all([
        apiFetch("/admin/products"),
        apiFetch("/categories"),
      ]);
      setProducts(productData.items);
      setCategories(categoryData);
    } catch (loadError) {
      setError(loadError.message || "Unable to load products.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const openCreate = () => {
    setModalProduct(null);
    setForm({ ...emptyProduct });
  };

  const openEdit = (product) => {
    setModalProduct(product);
    setForm({
      category_id: product.category_id || "",
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: String(product.price),
      sku: product.sku,
      stock_qty: String(product.stock_qty),
      min_stock_threshold: String(product.min_stock_threshold),
      status: product.status,
    });
  };

  const submitProduct = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = productPayload(form);
      await apiFetch(
        modalProduct
          ? `/admin/products/${modalProduct.id}`
          : "/admin/products",
        {
          method: modalProduct ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        }
      );
      setModalProduct(undefined);
      setRefreshKey((key) => key + 1);
    } catch (saveError) {
      setError(saveError.message || "Unable to save product.");
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (product) => {
    const status = product.status === "active" ? "draft" : "active";
    setError("");
    try {
      await apiFetch(`/admin/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setRefreshKey((key) => key + 1);
    } catch (saveError) {
      setError(saveError.message || "Unable to update product status.");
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
            <h1 className="text-3xl font-bold text-slate-800">Products</h1>
            <p className="mt-2 text-slate-500">
              Manage products and their catalog status.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-white"
            >
              Refresh
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={openCreate}
                className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
              >
                + Add Product
              </button>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-slate-600">Loading products...</p>
        ) : products.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center text-slate-600 shadow">
            No products have been created yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl bg-white shadow">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Minimum</th>
                  <th className="p-4">Status</th>
                  {canWrite && <th className="p-4">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} className="border-t">
                    <td className="p-4">
                      <div className="font-medium text-slate-800">
                        {product.name}
                      </div>
                      <div className="text-sm text-slate-500">{product.sku}</div>
                    </td>
                    <td className="p-4 text-slate-600">
                      {product.category_name || "—"}
                    </td>
                    <td className="p-4 text-slate-600">₹{product.price}</td>
                    <td className="p-4 text-slate-600">{product.stock_qty}</td>
                    <td className="p-4 text-slate-600">
                      {product.min_stock_threshold}
                    </td>
                    <td className="p-4 text-slate-600">{product.status}</td>
                    {canWrite && (
                      <td className="p-4">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(product)}
                            className="rounded border border-slate-300 px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setStatus(product)}
                            className="rounded border border-slate-300 px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            Set {product.status === "active" ? "draft" : "active"}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && categories.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">
            There are no categories yet. Product categories are optional.
          </p>
        )}
      </div>

      {canWrite && modalProduct !== undefined ? (
        <ProductModal
          title={modalProduct ? "Edit product" : "Create product"}
          form={form}
          setForm={setForm}
          categories={categories}
          saving={saving}
          onClose={() => setModalProduct(undefined)}
          onSubmit={submitProduct}
        />
      ) : null}
    </AdminLayout>
  );
}

function ProductModal({
  title,
  form,
  setForm,
  categories,
  saving,
  onClose,
  onSubmit,
}) {
  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
      <form
        onSubmit={onSubmit}
        className="my-8 w-full max-w-2xl space-y-4 rounded-xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800"
            aria-label="Close product form"
          >
            Close
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Name
            <input
              required
              maxLength="200"
              value={form.name}
              onChange={update("name")}
              className="w-full rounded border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Slug
            <input
              required
              maxLength="220"
              value={form.slug}
              onChange={update("slug")}
              className="w-full rounded border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            SKU
            <input
              required
              maxLength="64"
              value={form.sku}
              onChange={update("sku")}
              className="w-full rounded border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Category
            <select
              value={form.category_id}
              onChange={update("category_id")}
              className="w-full rounded border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">No category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Price
            <input
              required
              type="number"
              min="0"
              step="0.01"
              value={form.price}
              onChange={update("price")}
              className="w-full rounded border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Stock quantity
            <input
              required
              type="number"
              min="0"
              step="1"
              value={form.stock_qty}
              onChange={update("stock_qty")}
              className="w-full rounded border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Minimum stock threshold
            <input
              required
              type="number"
              min="0"
              step="1"
              value={form.min_stock_threshold}
              onChange={update("min_stock_threshold")}
              className="w-full rounded border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Status
            <select
              value={form.status}
              onChange={update("status")}
              className="w-full rounded border border-slate-300 bg-white px-3 py-2"
            >
              <option value="draft">draft</option>
              <option value="active">active</option>
              <option value="archived">archived</option>
            </select>
          </label>
        </div>
        <label className="block space-y-1 text-sm font-medium text-slate-700">
          Description
          <textarea
            value={form.description}
            onChange={update("description")}
            className="w-full rounded border border-slate-300 px-3 py-2"
            rows="3"
          />
        </label>
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-300 px-4 py-2 text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save product"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default AdminProducts;
