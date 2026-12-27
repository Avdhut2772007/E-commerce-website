
import React from "react";
import AdminLayout from "./layout";

function AdminProducts({ activePage, onNavigate, onLogout }) {
  const products = [
    {
      id: 1,
      name: "Product One",
      sku: "PRD001",
      price: "₹500",
      category_id: 1,
      stock_qty: 25,
      min_stock_threshold: 10,
      status: "active",
    },
    {
      id: 2,
      name: "Product Two",
      sku: "PRD002",
      price: "₹800",
      category_id: 1,
      stock_qty: 10,
      min_stock_threshold: 10,
      status: "active",
    },
    {
      id: 3,
      name: "Product Three",
      sku: "PRD003",
      price: "₹300",
      category_id: 1,
      stock_qty: 0,
      min_stock_threshold: 10,
      status: "draft",
    },
  ];

  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
    >
      <div>
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">
              Products
            </h1>
            <p className="text-slate-500 mt-2">
              Manage your store products and inventory.
            </p>
          </div>

          <button
            type="button"
            onClick={() => alert("Add Product feature will be added next.")}
            className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg font-semibold"
          >
            + Add Product
          </button>
        </div>

        <div className="bg-white rounded-xl shadow overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4">Product Name</th>
                <th className="p-4">SKU</th>
                <th className="p-4">Price</th>
                <th className="p-4">Stock Quantity</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>

            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-t">
                  <td className="p-4 font-medium text-slate-800">
                    {product.name}
                  </td>
                  <td className="p-4 text-slate-600">
                    {product.sku}
                  </td>
                  <td className="p-4 text-slate-600">
                    {product.price}
                  </td>
                  <td className="p-4 text-slate-600">
                    {product.stock_qty}
                  </td>
                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-sm ${
                      product.status === "active"
                        ? "bg-green-100 text-green-700"
                        : product.status === "draft"
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-slate-100 text-slate-600"
                    }`}>
                      {product.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}

export default AdminProducts;
