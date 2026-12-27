
import React from "react";
import AdminLayout from "./layout";

function AdminInventory({ activePage, onNavigate, onLogout }) {
  const inventory = [
    {
      id: 1,
      name: "Product One",
      sku: "PRD001",
      stock_qty: 25,
      min_stock_threshold: 10,
    },
    {
      id: 2,
      name: "Product Two",
      sku: "PRD002",
      stock_qty: 5,
      min_stock_threshold: 10,
    },
    {
      id: 3,
      name: "Product Three",
      sku: "PRD003",
      stock_qty: 0,
      min_stock_threshold: 10,
    },
  ];

  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
    >
      <div>
        <h1 className="text-3xl font-bold text-slate-800">
          Inventory Management
        </h1>

        <p className="text-slate-500 mt-2 mb-8">
          Monitor product stock and low-stock alerts.
        </p>

        <div className="bg-white rounded-xl shadow overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4">Product Name</th>
                <th className="p-4">SKU</th>
                <th className="p-4">Available Stock</th>
                <th className="p-4">Minimum Stock</th>
                <th className="p-4">Stock Status</th>
              </tr>
            </thead>

            <tbody>
              {inventory.map((item) => {
                const isLowStock =
                  item.stock_qty <= item.min_stock_threshold;

                return (
                  <tr key={item.id} className="border-t">
                    <td className="p-4 font-medium text-slate-800">
                      {item.name}
                    </td>

                    <td className="p-4 text-slate-600">
                      {item.sku}
                    </td>

                    <td className="p-4 text-slate-600">
                      {item.stock_qty}
                    </td>

                    <td className="p-4 text-slate-600">
                      {item.min_stock_threshold}
                    </td>

                    <td className="p-4">
                      <span className={`px-3 py-1 rounded-full text-sm ${
                        item.stock_qty === 0
                          ? "bg-red-100 text-red-700"
                          : isLowStock
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-green-100 text-green-700"
                      }`}>
                        {item.stock_qty === 0
                          ? "Out of Stock"
                          : isLowStock
                          ? "Low Stock"
                          : "In Stock"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}

export default AdminInventory;
