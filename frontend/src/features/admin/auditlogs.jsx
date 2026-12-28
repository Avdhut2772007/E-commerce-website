import React, { useCallback, useEffect, useState } from "react";
import AdminLayout from "./layout";
import { apiFetch } from "./api";

function formatDetails(details) {
  if (details == null) {
    return "—";
  }
  return typeof details === "string"
    ? details
    : JSON.stringify(details, null, 2);
}

function AdminAuditLogs({ activePage, onNavigate, onLogout }) {
  const [logs, setLogs] = useState([]);
  const [filters, setFilters] = useState({ action: "", target_type: "" });
  const [action, setAction] = useState("");
  const [targetType, setTargetType] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ limit: "100", offset: "0" });
      if (filters.action) {
        query.set("action", filters.action);
      }
      if (filters.target_type) {
        query.set("target_type", filters.target_type);
      }
      const response = await apiFetch(`/admin/audit-logs?${query.toString()}`);
      setLogs(response.items);
    } catch (loadError) {
      setError(loadError.message || "Unable to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs, refreshKey]);

  const applyFilters = (event) => {
    event.preventDefault();
    setFilters({ action: action.trim(), target_type: targetType.trim() });
  };

  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
    >
      <div>
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-slate-800">Audit Logs</h1>
          <p className="mt-2 text-slate-500">
            Review recorded admin actions.
          </p>
        </div>

        <form
          onSubmit={applyFilters}
          className="mb-6 flex flex-wrap items-end gap-3 rounded-xl bg-white p-4 shadow"
        >
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Exact action
            <input
              value={action}
              onChange={(event) => setAction(event.target.value)}
              className="block rounded border border-slate-300 px-3 py-2"
              placeholder="admin.order.status_update"
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            Exact entity type
            <input
              value={targetType}
              onChange={(event) => setTargetType(event.target.value)}
              className="block rounded border border-slate-300 px-3 py-2"
              placeholder="product, order, admin_user"
            />
          </label>
          <button
            type="submit"
            className="rounded bg-blue-600 px-4 py-2 font-semibold text-white"
          >
            Apply filters
          </button>
          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            className="rounded border border-slate-300 px-4 py-2 font-semibold text-slate-700"
          >
            Refresh
          </button>
        </form>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-slate-600">Loading audit logs...</p>
        ) : logs.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center text-slate-600 shadow">
            No audit entries match these filters.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl bg-white shadow">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-4">Timestamp</th>
                  <th className="p-4">Actor ID</th>
                  <th className="p-4">Action</th>
                  <th className="p-4">Entity</th>
                  <th className="p-4">Details</th>
                  <th className="p-4">IP address</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-t align-top">
                    <td className="whitespace-nowrap p-4 text-slate-600">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="p-4 text-slate-600">{log.actor_id || "—"}</td>
                    <td className="p-4 font-medium text-slate-800">
                      {log.action}
                    </td>
                    <td className="p-4 text-slate-600">
                      {log.target_type}
                      <div className="break-all text-xs text-slate-500">
                        {log.target_id || "—"}
                      </div>
                    </td>
                    <td className="max-w-md p-4 text-sm text-slate-600">
                      <pre className="whitespace-pre-wrap break-words font-sans">
                        {formatDetails(log.details)}
                      </pre>
                    </td>
                    <td className="p-4 text-slate-600">{log.ip_address || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}

export default AdminAuditLogs;
