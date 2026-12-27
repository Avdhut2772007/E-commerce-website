import React, { useState } from "react";
import AdminAuditLogs from "./auditlogs";
import AdminDashboard from "./dashboard";
import AdminInventory from "./inventory";
import AdminLogin from "./login";
import AdminOrders from "./orders";
import AdminProducts from "./products";
import AdminTeam from "./team";
import { AuthProvider, useAuth } from "./auth";
import ProtectedRoute from "./ProtectedRoute";

const pages = {
  dashboard: { Component: AdminDashboard, permission: "dashboard" },
  products: { Component: AdminProducts, permission: "products" },
  orders: { Component: AdminOrders, permission: "orders" },
  inventory: { Component: AdminInventory, permission: "inventory" },
  team: { Component: AdminTeam, permission: "team" },
  auditlogs: { Component: AdminAuditLogs, permission: "auditlogs" },
};

function AdminPortal({ onNavigate }) {
  const [activePage, setActivePage] = useState("dashboard");
  const { user, loading, sessionError, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <p className="text-slate-600">Checking your session...</p>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <p role="alert" className="max-w-lg text-red-700">
          Unable to check the admin session: {sessionError.message}
        </p>
      </div>
    );
  }

  if (!user) {
    return <AdminLogin onLoginSuccess={() => onNavigate?.("/admin")} />;
  }

  const page = pages[activePage] || pages.dashboard;
  const Page = page.Component;

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : "Unable to log out."
      );
    } finally {
      onNavigate?.("/admin/login");
    }
  };

  return (
    <ProtectedRoute permission={page.permission}>
      <Page
        activePage={activePage}
        onNavigate={setActivePage}
        onLogout={handleLogout}
      />
    </ProtectedRoute>
  );
}

export default function AdminApp({ onNavigate }) {
  return (
    <AuthProvider>
      <AdminPortal onNavigate={onNavigate} />
    </AuthProvider>
  );
}
