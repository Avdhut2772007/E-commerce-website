
import React from "react";
import AdminLayout from "./layout";

function AdminAuditLogs({ activePage, onNavigate, onLogout }) {
  const logs = [
    {
      id: 1,
      admin: "Rahul Sharma",
      action: "Added a new product",
      module: "Products",
      date: "27 Dec 2026",
      time: "10:30 AM",
    },
    {
      id: 2,
      admin: "Amit Patil",
      action: "Updated order status",
      module: "Orders",
      date: "27 Dec 2026",
      time: "11:15 AM",
    },
    {
      id: 3,
      admin: "Priya Singh",
      action: "Updated product stock",
      module: "Inventory",
      date: "27 Dec 2026",
      time: "12:00 PM",
    },
    {
      id: 4,
      admin: "Rahul Sharma",
      action: "Changed team member role",
      module: "Team",
      date: "27 Dec 2026",
      time: "01:30 PM",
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
          Audit Logs
        </h1>

        <p className="text-slate-500 mt-2 mb-8">
          Track activities performed by admin team members.
        </p>

        <div className="bg-white rounded-xl shadow overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4">Admin</th>
                <th className="p-4">Activity</th>
                <th className="p-4">Module</th>
                <th className="p-4">Date</th>
                <th className="p-4">Time</th>
              </tr>
            </thead>

            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-t">
                  <td className="p-4 font-medium text-slate-800">
                    {log.admin}
                  </td>

                  <td className="p-4 text-slate-600">
                    {log.action}
                  </td>

                  <td className="p-4 text-slate-600">
                    {log.module}
                  </td>

                  <td className="p-4 text-slate-600">
                    {log.date}
                  </td>

                  <td className="p-4 text-slate-600">
                    {log.time}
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

export default AdminAuditLogs;
