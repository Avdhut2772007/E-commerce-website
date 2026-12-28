import React, { useCallback, useEffect, useState } from "react";
import AdminLayout from "./layout";
import { apiFetch } from "./api";
import { hasPermission } from "./permissions";
import { ADMIN_ROLES, ROLE_LABELS } from "./roles";
import { useAuth } from "./auth";

const roleValues = Object.values(ADMIN_ROLES);
const emptyMember = { email: "", full_name: "", role: "support_agent", password: "" };

function AdminTeam({ activePage, onNavigate, onLogout }) {
  const { user } = useAuth();
  const canWrite = hasPermission(user?.role, "teamWrite");
  const [members, setMembers] = useState([]);
  const [roleDrafts, setRoleDrafts] = useState({});
  const [form, setForm] = useState(emptyMember);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/admin/staff?limit=100&offset=0");
      setMembers(response.items);
      setRoleDrafts(
        Object.fromEntries(response.items.map((member) => [member.id, member.role]))
      );
    } catch (loadError) {
      setError(loadError.message || "Unable to load team members.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMembers();
  }, [loadMembers, refreshKey]);

  const updateMemberForm = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const createMember = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiFetch("/admin/staff", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setForm({ ...emptyMember });
      setShowForm(false);
      setNotice("Team member created.");
      setRefreshKey((key) => key + 1);
    } catch (saveError) {
      setError(saveError.message || "Unable to create team member.");
    } finally {
      setSaving(false);
    }
  };

  const updateRole = async (member) => {
    const role = roleDrafts[member.id];
    if (role === member.role) {
      return;
    }
    setError("");
    setNotice("");
    try {
      await apiFetch(`/admin/staff/${member.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      setNotice("Team member role updated.");
      setRefreshKey((key) => key + 1);
    } catch (updateError) {
      setError(updateError.message || "Unable to update team member role.");
    }
  };

  const toggleActive = async (member) => {
    setError("");
    setNotice("");
    try {
      await apiFetch(`/admin/staff/${member.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !member.is_active }),
      });
      setNotice(`Team member ${member.is_active ? "deactivated" : "activated"}.`);
      setRefreshKey((key) => key + 1);
    } catch (updateError) {
      setError(updateError.message || "Unable to update team member.");
    }
  };

  return (
    <AdminLayout
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
    >
      <div>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Team &amp; Roles</h1>
            <p className="mt-2 text-slate-500">
              {canWrite
                ? "Manage staff accounts and their access."
                : "View staff accounts and their access."}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setRefreshKey((key) => key + 1)}
              className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-white"
            >
              Refresh
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={() => {
                  setForm({ ...emptyMember });
                  setShowForm(true);
                }}
                className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
              >
                + Add Member
              </button>
            )}
          </div>
        </div>

        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 p-4 text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mb-4 rounded-lg bg-green-50 p-4 text-green-700">
            {notice}
          </p>
        )}

        {loading ? (
          <p className="text-slate-600">Loading team members...</p>
        ) : members.length === 0 ? (
          <div className="rounded-xl bg-white p-8 text-center text-slate-600 shadow">
            No staff accounts were found.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl bg-white shadow">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="p-4">Full name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Active</th>
                  {canWrite && <th className="p-4">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.id} className="border-t">
                    <td className="p-4 font-medium text-slate-800">
                      {member.full_name}
                    </td>
                    <td className="p-4 text-slate-600">{member.email}</td>
                    <td className="p-4">
                      {canWrite ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`${member.full_name} role`}
                            value={roleDrafts[member.id] || member.role}
                            onChange={(event) =>
                              setRoleDrafts((current) => ({
                                ...current,
                                [member.id]: event.target.value,
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1"
                          >
                            {roleValues.map((role) => (
                              <option key={role} value={role}>
                                {ROLE_LABELS[role]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={
                              member.id === user?.id ||
                              roleDrafts[member.id] === member.role
                            }
                            onClick={() => updateRole(member)}
                            className="rounded border border-slate-300 px-2 py-1 text-sm text-slate-700 disabled:opacity-50"
                          >
                            Save role
                          </button>
                        </div>
                      ) : (
                        ROLE_LABELS[member.role] || member.role
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`rounded-full px-3 py-1 text-sm ${
                          member.is_active
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {member.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    {canWrite && (
                      <td className="p-4">
                        <button
                          type="button"
                          disabled={member.id === user?.id && member.is_active}
                          onClick={() => toggleActive(member)}
                          className="rounded border border-slate-300 px-3 py-1 text-sm text-slate-700 disabled:opacity-50"
                        >
                          {member.is_active ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canWrite && showForm && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <form
            onSubmit={createMember}
            className="my-8 w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">Add team member</h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Full name
              <input
                required
                maxLength="120"
                value={form.full_name}
                onChange={updateMemberForm("full_name")}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Email
              <input
                required
                type="email"
                maxLength="255"
                value={form.email}
                onChange={updateMemberForm("email")}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Role
              <select
                value={form.role}
                onChange={updateMemberForm("role")}
                className="w-full rounded border border-slate-300 bg-white px-3 py-2"
              >
                {roleValues.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Initial password
              <input
                required
                type="password"
                maxLength="128"
                value={form.password}
                onChange={updateMemberForm("password")}
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
            </label>
            <p className="text-xs text-slate-500">
              The password is sent once to provision the account and is not shown after creation.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded border border-slate-300 px-4 py-2 text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Creating..." : "Create member"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}

export default AdminTeam;
