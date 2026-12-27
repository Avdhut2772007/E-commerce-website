import React from "react";
import AdminLayout from "./layout";

function AdminOrders({ activePage, onNavigate, onLogout }) {
  const orders = [
    {
      id: "ORD001",
      customer: "Rahul Sharma",
      date: "27 Dec 2026",
      amount: "₹1,500",
      status: "Delivered",
    },
    {
      id: "ORD002",
      customer: "Amit Patil",
      date: "27 Dec 2026",
      amount: "₹2,000",
      status: "Pending",
    },
    {
      id: "ORD003",
      customer: "Priya Singh",
      date: "26 Dec 2026",
      amount: "₹800",
      status: "Shipped",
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
          Order Management
        </h1>

        <p className="text-slate-500 mt-2 mb-8">
          View and manage customer orders.
        </p>

        <div className="bg-white rounded-xl shadow overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4">Order ID</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Date</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>

            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-t">
                  <td className="p-4 font-semibold text-slate-800">
                    {order.id}
                  </td>

                  <td className="p-4 text-slate-600">
                    {order.customer}
                  </td>

                  <td className="p-4 text-slate-600">
                    {order.date}
                  </td>

                  <td className="p-4 text-slate-600">
                    {order.amount}
                  </td>

                  <td className="p-4">
                    <span className={`px-3 py-1 rounded-full text-sm ${
                      order.status === "Delivered"
                        ? "bg-green-100 text-green-700"
                        : order.status === "Pending"
                        ? "bg-yellow-100 text-yellow-700"
                        : "bg-blue-100 text-blue-700"
                    }`}>
                      {order.status}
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

export default AdminOrders;
