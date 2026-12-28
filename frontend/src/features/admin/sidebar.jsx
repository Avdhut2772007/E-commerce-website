
import React from "react";
import { hasPermission } from "./permissions";

function AdminSidebar({ role, activePage, onNavigate }) {
  const menuItems = [
    { name: "Dashboard", permission: "dashboard", page: "dashboard" },
    { name: "Products", permission: "products", page: "products" },
    { name: "Orders", permission: "orders", page: "orders" },
    { name: "Inventory", permission: "inventory", page: "inventory" },
    { name: "Team & Roles", permission: "team", page: "team" },
    { name: "Audit Logs", permission: "auditlogs", page: "auditlogs" },
  ];

  const allowedItems = menuItems.filter((item) =>
    hasPermission(role, item.permission)
  );

  return (
    <aside className="w-64 min-h-screen bg-slate-900 text-white p-6">
      <h2 className="text-2xl font-bold mb-10">
        Admin Panel
      </h2>

      <nav>
        <ul className="space-y-3">
          {allowedItems.map((item) => (
            <li key={item.permission}>
              <button
                type="button"
                aria-current={activePage === item.page ? "page" : undefined}
                onClick={() => onNavigate?.(item.page)}
                className={`w-full text-left px-4 py-3 rounded-lg transition ${
                  activePage === item.page
                    ? "bg-slate-800 text-white"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                {item.name}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}

export default AdminSidebar;
