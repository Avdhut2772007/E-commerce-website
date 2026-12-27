
import React from "react";
import { hasPermission } from "./permissions";
import { useAuth } from "./auth";

function ProtectedRoute({ permission, children }) {
  const { user, loading, sessionError } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <p className="text-slate-600">Checking your session...</p>
      </div>
    );
  }

  if (sessionError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <p role="alert" className="text-red-700">
          {sessionError.message}
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="bg-white p-8 rounded-xl shadow text-center">
          <h1 className="text-2xl font-bold text-slate-800">
            Sign in required
          </h1>
          <a
            className="text-blue-600 underline mt-3 inline-block"
            href="/admin/login"
          >
            Go to admin login
          </a>
        </div>
      </div>
    );
  }

  const allowed = hasPermission(user.role, permission);

  if (!allowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="bg-white p-8 rounded-xl shadow text-center">
          <h1 className="text-3xl font-bold text-red-600">
            Access Denied
          </h1>

          <p className="text-slate-600 mt-3">
            You do not have permission to view this page.
          </p>
        </div>
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
