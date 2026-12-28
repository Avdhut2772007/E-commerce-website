import React, { useEffect, useState } from "react";
import {
  cancelCustomerOrder,
  createCustomerAddress,
  deleteCustomerAddress,
  getCustomerAddresses,
  getCustomerMe,
  getCustomerOrders,
  loginCustomer,
  logoutCustomer,
  registerCustomer,
  updateCustomerAddress,
} from "./api";

const emptyAddress = {
  label: "Home",
  recipient_name: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postal_code: "",
  country: "India",
  is_default: false,
};

function money(value) {
  return Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function ErrorMessage({ error }) {
  if (!error) return null;
  return (
    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
      {error}
    </div>
  );
}

function AddressFields({ value, onChange, submitLabel, onSubmit, onCancel, busy, error }) {
  const set = (field) => (event) => {
    const fieldValue =
      event.target.type === "checkbox" ? event.target.checked : event.target.value;
    onChange({ ...value, [field]: fieldValue });
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      className="space-y-3"
    >
      <ErrorMessage error={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <input className="rounded-lg border px-3 py-2 text-sm" value={value.label} onChange={set("label")} placeholder="Label" maxLength={40} required />
        <input className="rounded-lg border px-3 py-2 text-sm" value={value.recipient_name} onChange={set("recipient_name")} placeholder="Recipient name" maxLength={120} required />
        <input className="rounded-lg border px-3 py-2 text-sm" value={value.phone} onChange={set("phone")} placeholder="Phone" maxLength={20} required />
        <input className="rounded-lg border px-3 py-2 text-sm" value={value.country} onChange={set("country")} placeholder="Country" maxLength={60} required />
      </div>
      <input className="w-full rounded-lg border px-3 py-2 text-sm" value={value.line1} onChange={set("line1")} placeholder="Address line 1" maxLength={200} required />
      <input className="w-full rounded-lg border px-3 py-2 text-sm" value={value.line2 || ""} onChange={set("line2")} placeholder="Address line 2 (optional)" maxLength={200} />
      <div className="grid gap-3 sm:grid-cols-3">
        <input className="rounded-lg border px-3 py-2 text-sm" value={value.city} onChange={set("city")} placeholder="City" maxLength={100} required />
        <input className="rounded-lg border px-3 py-2 text-sm" value={value.state} onChange={set("state")} placeholder="State" maxLength={100} required />
        <input className="rounded-lg border px-3 py-2 text-sm" value={value.postal_code} onChange={set("postal_code")} placeholder="Postal code" maxLength={20} required />
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={value.is_default} onChange={set("is_default")} />
        Make default address
      </label>
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? "Saving..." : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg border px-4 py-2 text-sm font-semibold">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

export default function CustomerAccount({ open, onClose, initialTab = "account", onSessionChange }) {
  const [tab, setTab] = useState(initialTab);
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ email: "", full_name: "", phone: "", password: "" });
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [addressForm, setAddressForm] = useState(emptyAddress);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressEditorOpen, setAddressEditorOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function hydrate() {
    setLoading(true);
    setError("");
    try {
      const profile = await getCustomerMe();
      setCustomer(profile);
      onSessionChange?.(profile);
      const [addressItems, orderItems] = await Promise.all([
        getCustomerAddresses(),
        getCustomerOrders({ limit: 20, offset: 0 }),
      ]);
      setAddresses(addressItems);
      setOrders(orderItems.items);
    } catch (requestError) {
      setCustomer(null);
      onSessionChange?.(null);
      if (requestError.status && requestError.status !== 401) {
        setError(requestError.message);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      hydrate();
    }
  }, [open, initialTab]);

  async function refreshAccountData() {
    const [addressItems, orderItems] = await Promise.all([
      getCustomerAddresses(),
      getCustomerOrders({ limit: 20, offset: 0 }),
    ]);
    setAddresses(addressItems);
    setOrders(orderItems.items);
  }

  async function submitAuth(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      let result;
      if (authMode === "register") {
        await registerCustomer({
          email: authForm.email,
          full_name: authForm.full_name,
          phone: authForm.phone || null,
          password: authForm.password,
        });
        result = await loginCustomer({
          email: authForm.email,
          password: authForm.password,
        });
      } else {
        result = await loginCustomer({
          email: authForm.email,
          password: authForm.password,
        });
      }
      setCustomer(result.customer);
      onSessionChange?.(result.customer);
      setTab("account");
      await refreshAccountData();
    } catch (requestError) {
      setError(requestError.message || "Authentication failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitLogout() {
    setBusy(true);
    setError("");
    try {
      await logoutCustomer();
      setCustomer(null);
      setAddresses([]);
      setOrders([]);
      onSessionChange?.(null);
      setTab("account");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function editAddress(address) {
    setAddressForm({
      label: address.label,
      recipient_name: address.recipient_name,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2 || "",
      city: address.city,
      state: address.state,
      postal_code: address.postal_code,
      country: address.country,
      is_default: address.is_default,
    });
    setEditingAddressId(address.id);
    setAddressEditorOpen(true);
    setError("");
  }

  async function saveAddress() {
    setBusy(true);
    setError("");
    try {
      if (editingAddressId) {
        await updateCustomerAddress(editingAddressId, addressForm);
      } else {
        await createCustomerAddress(addressForm);
      }
      setAddressEditorOpen(false);
      setEditingAddressId(null);
      setAddressForm(emptyAddress);
      await refreshAccountData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeAddress(addressId) {
    if (!window.confirm("Delete this saved address?")) return;
    setBusy(true);
    setError("");
    try {
      await deleteCustomerAddress(addressId);
      await refreshAccountData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function cancelOrder(orderId) {
    if (!window.confirm("Cancel this processing order?")) return;
    setBusy(true);
    setError("");
    try {
      await cancelCustomerOrder(orderId);
      await refreshAccountData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-slate-950/60">
      <aside className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl" role="dialog" aria-modal="true" aria-label="Customer account">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="text-lg font-bold">ShopKart Account</h2>
          <button type="button" onClick={onClose} className="rounded-lg border px-3 py-1.5 text-xs font-semibold">Close</button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Checking session...</div>
        ) : (
          <>
            {!customer ? (
              <div className="flex-1 overflow-y-auto p-5">
                <div className="mb-5 flex rounded-lg bg-slate-100 p-1">
                  {["login", "register"].map((mode) => (
                    <button key={mode} type="button" onClick={() => { setAuthMode(mode); setError(""); }} className={`flex-1 rounded-md py-2 text-sm font-semibold ${authMode === mode ? "bg-white shadow" : "text-slate-600"}`}>
                      {mode === "login" ? "Login" : "Register"}
                    </button>
                  ))}
                </div>
                <ErrorMessage error={error} />
                <form onSubmit={submitAuth} className="mt-4 space-y-3">
                  {authMode === "register" && (
                    <>
                      <input className="w-full rounded-lg border px-3 py-2.5 text-sm" value={authForm.full_name} onChange={(event) => setAuthForm({ ...authForm, full_name: event.target.value })} placeholder="Full name" maxLength={120} required />
                      <input className="w-full rounded-lg border px-3 py-2.5 text-sm" value={authForm.phone} onChange={(event) => setAuthForm({ ...authForm, phone: event.target.value })} placeholder="Phone (optional)" maxLength={20} />
                    </>
                  )}
                  <input type="email" className="w-full rounded-lg border px-3 py-2.5 text-sm" value={authForm.email} onChange={(event) => setAuthForm({ ...authForm, email: event.target.value })} placeholder="Email" maxLength={255} required />
                  <input type="password" className="w-full rounded-lg border px-3 py-2.5 text-sm" value={authForm.password} onChange={(event) => setAuthForm({ ...authForm, password: event.target.value })} placeholder="Password (8-128 characters)" minLength={8} maxLength={128} required />
                  <button type="submit" disabled={busy} className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-bold text-white disabled:opacity-50">
                    {busy ? "Please wait..." : authMode === "login" ? "Login" : "Create account"}
                  </button>
                </form>
              </div>
            ) : (
              <>
                <div className="border-b px-5 py-3">
                  <p className="font-semibold">{customer.full_name}</p>
                  <p className="text-xs text-slate-500">{customer.email}</p>
                </div>
                <div className="flex gap-1 border-b px-3 pt-2">
                  {[
                    ["account", "Profile"],
                    ["addresses", "Addresses"],
                    ["orders", "Orders"],
                  ].map(([id, label]) => (
                    <button key={id} type="button" onClick={() => { setTab(id); setError(""); }} className={`px-3 py-2 text-sm font-semibold ${tab === id ? "border-b-2 border-slate-900" : "text-slate-500"}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <div className="flex-1 overflow-y-auto p-5">
                  <ErrorMessage error={error} />
                  {tab === "account" && (
                    <div className="space-y-4">
                      <div className="rounded-xl border p-4 text-sm">
                        <p><span className="text-slate-500">Name:</span> {customer.full_name}</p>
                        <p className="mt-1"><span className="text-slate-500">Phone:</span> {customer.phone || "Not provided"}</p>
                      </div>
                      <button type="button" onClick={submitLogout} disabled={busy} className="rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50">
                        Logout
                      </button>
                    </div>
                  )}
                  {tab === "addresses" && (
                    <div className="space-y-4">
                      <button type="button" onClick={() => { setAddressForm(emptyAddress); setEditingAddressId(null); setAddressEditorOpen(true); setError(""); }} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
                        Add address
                      </button>
                      {addressEditorOpen && (
                        <div className="rounded-xl border p-4">
                          <AddressFields value={addressForm} onChange={setAddressForm} submitLabel={editingAddressId ? "Save address" : "Add address"} onSubmit={saveAddress} onCancel={() => setAddressEditorOpen(false)} busy={busy} error={error} />
                        </div>
                      )}
                      {addresses.length === 0 ? (
                        <p className="text-sm text-slate-500">No saved addresses.</p>
                      ) : addresses.map((address) => (
                        <div key={address.id} className="rounded-xl border p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="text-sm">
                              <p className="font-semibold">{address.label}{address.is_default ? " · Default" : ""}</p>
                              <p>{address.recipient_name} · {address.phone}</p>
                              <p>{address.line1}{address.line2 ? `, ${address.line2}` : ""}</p>
                              <p>{address.city}, {address.state} {address.postal_code}</p>
                              <p>{address.country}</p>
                            </div>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => editAddress(address)} className="text-xs font-semibold text-blue-700">Edit</button>
                              <button type="button" onClick={() => removeAddress(address.id)} className="text-xs font-semibold text-rose-700">Delete</button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {tab === "orders" && (
                    <div className="space-y-4">
                      {orders.length === 0 ? (
                        <p className="text-sm text-slate-500">No orders yet.</p>
                      ) : orders.map((order) => (
                        <div key={order.id} className="rounded-xl border p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-semibold">{order.order_number}</p>
                              <p className="text-xs text-slate-500">Status: {order.status}</p>
                              <p className="text-xs text-slate-500">Payment: {order.payment_status}</p>
                            </div>
                            {order.status === "processing" && (
                              <button type="button" onClick={() => cancelOrder(order.id)} disabled={busy} className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50">
                                Cancel order
                              </button>
                            )}
                          </div>
                          <div className="mt-3 space-y-2 border-t pt-3">
                            {order.items.map((item) => (
                              <div key={item.id} className="flex justify-between text-sm">
                                <div>
                                  <p className="font-medium">{item.product_name_snapshot}</p>
                                  <p className="text-xs text-slate-500">SKU: {item.sku_snapshot}{item.variant_id ? ` · Variant: ${item.variant_id}` : ""} · Qty: {item.quantity}</p>
                                </div>
                                <span className="font-semibold">₹{money(Number(item.unit_price) * item.quantity)}</span>
                              </div>
                            ))}
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-1 border-t pt-3 text-sm">
                            <span className="text-slate-500">Subtotal</span><span className="text-right">₹{money(order.subtotal)}</span>
                            <span className="text-slate-500">Discount</span><span className="text-right">₹{money(order.discount_amount)}</span>
                            <span className="text-slate-500">Shipping</span><span className="text-right">₹{money(order.shipping_fee)}</span>
                            <span className="font-bold">Total</span><span className="text-right font-bold">₹{money(order.total_amount)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
