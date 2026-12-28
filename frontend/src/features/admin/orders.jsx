import React, { useCallback, useEffect, useState } from "react";
import AdminLayout from "./layout";
import { apiFetch } from "./api";
import { hasPermission } from "./permissions";
import { useAuth } from "./auth";

const ORDER_STATUSES = ["processing", "shipped", "delivered", "cancelled"];

function money(amount) {
  return `₹${amount}`;
}

function legalNextStatuses(status) {
  if (status === "processing") {
    return ["shipped", "cancelled"];
  }
  if (status === "shipped") {
    return ["delivered"];
  }
  return [];
}

function AdminOrders({ activePage, onNavigate, onLogout }) {
  const { user } = useAuth();
  const canWrite = hasPermission(user?.role, "orderWrite");
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ limit: "100", offset: "0" });
      if (statusFilter) {
        query.set("status", statusFilter);
      }
      const response = await apiFetch(`/admin/orders?${query.toString()}`);
      setOrders(response.items);
    } catch (loadError) {
      setError(loadError.message || "Unable to load orders.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders, refreshKey]);

  const updateStatus = async (order, status) => {
    if (status === "cancelled" && !window.confirm("Cancel this order?")) {
      return;
    }
    setUpdatingId(order.id);
    setError("");
    try {
      await apiFetch(`/admin/orders/${order.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setRefreshKey((key) => key + 1);
    } catch (updateError) {
      setError(updateError.message || "Unable to update order status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
    >
      <div>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">
              Order Management
            </h1>
            <p className="mt-2 text-slate-500">
              View orders and update their allowed fulfillment status.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-slate-700">
              Status
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="ml-2 rounded border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">All statuses</option>
                {ORDER_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-white"
            >
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-slate-600">Loading orders...</p>
        ) : orders.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center text-slate-600 shadow">
            No orders match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl bg-white shadow">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-4">Order</th>
                  <th className="p-4">Date</th>
                  <th className="p-4">Total</th>
                  <th className="p-4">Status</th>
                  {canWrite && <th className="p-4">Actions</th>}
                  <th className="p-4">Details</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => {
                  const transitions = legalNextStatuses(order.status);
                  return (
                    <tr key={order.id} className="border-t align-top">
                      <td className="p-4 font-semibold text-slate-800">
                        {order.order_number}
                      </td>
                      <td className="p-4 text-slate-600">
                        {new Date(order.created_at).toLocaleString()}
                      </td>
                      <td className="p-4 text-slate-600">
                        {money(order.total_amount)}
                      </td>
                      <td className="p-4 text-slate-600">{order.status}</td>
                      {canWrite && (
                        <td className="p-4">
                          <div className="flex flex-wrap gap-2">
                            {transitions.map((status) => (
                              <button
                                key={status}
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={() => updateStatus(order, status)}
                                className="rounded border border-slate-300 px-3 py-1 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                              >
                                {status === "cancelled"
                                  ? "Cancel"
                                  : `Mark ${status}`}
                              </button>
                            ))}
                          </div>
                        </td>
                      )}
                      <td className="p-4">
                        <details>
                          <summary className="cursor-pointer text-blue-700">
                            View details
                          </summary>
                          <div className="mt-3 min-w-64 space-y-3 text-sm text-slate-600">
                            <div>
                              <strong>Order status:</strong> {order.status}
                              <br />
                              <strong>Payment status:</strong>{" "}
                              {order.payment_status}
                            </div>
                            <div>
                              <strong>Items</strong>
                              {order.items.map((item) => (
                                <div key={item.id}>
                                  {item.product_name_snapshot} × {item.quantity}
                                  {" — "}
                                  {money(item.unit_price)}
                                </div>
                              ))}
                            </div>
                            <div>
                              <strong>Shipping address</strong>
                              <pre className="whitespace-pre-wrap font-sans">
                                {JSON.stringify(order.shipping_address, null, 2)}
                              </pre>
                            </div>
                            <div>
                              <strong>Subtotal:</strong> {money(order.subtotal)}
                              <br />
                              <strong>Discount:</strong>{" "}
                              {money(order.discount_amount)}
                              <br />
                              <strong>Shipping:</strong>{" "}
                              {money(order.shipping_fee)}
                              <br />
                              <strong>Total:</strong> {money(order.total_amount)}
                            </div>
                          </div>
                        </details>
                      </td>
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

export default AdminOrders;
