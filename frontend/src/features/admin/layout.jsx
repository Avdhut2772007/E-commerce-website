
import React from "react";
import AdminSidebar from "./sidebar";
import { useAuth } from "./auth";

function AdminLayout({ children, activePage, onNavigate, onLogout }) {
  const { user } = useAuth();

  if (!user?.role) {
    return null;
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      <AdminSidebar
        role={user.role}
        activePage={activePage}
        onNavigate={onNavigate}
      />

      <main className="flex-1 p-6 overflow-x-auto">
        <div className="flex justify-end items-center gap-4 mb-6">
          <span className="text-sm text-slate-600">
            {user.email || user.name}
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="border border-slate-300 rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-white"
          >
            Log out
          </button>
        </div>
        {children}
      </main>
    </div>
  );
}

export default AdminLayout;
