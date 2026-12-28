const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

export class ApiError extends Error {
  constructor(status, detail) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
  }
}

function formatDetail(detail) {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const location = Array.isArray(item.loc)
          ? item.loc.filter((part) => part !== "body").join(".")
          : "";
        return `${location ? `${location}: ` : ""}${item.msg || "Invalid value"}`;
      })
      .join(" | ");
  }
  return "Request failed";
}

async function request(
  path,
  { method = "GET", body, signal, headers } = {},
) {
  const options = {
    method,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    signal,
  };
  if (body !== undefined) options.body = JSON.stringify(body);

  const response = await fetch(`${API_BASE_URL}${path}`, options);

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const responseBody = await response.json();
      detail = formatDetail(responseBody.detail);
    } catch (error) {
      if (error instanceof ApiError) throw error;
    }
    throw new ApiError(response.status, detail);
  }

  if (response.status === 204) return null;
  return response.json();
}

export function getCategories(options) {
  return request("/categories", options);
}

export function getProducts(
  { search, categoryId, sort = "newest", limit = 20, offset = 0 },
  options,
) {
  const params = new URLSearchParams({
    sort,
    limit: String(limit),
    offset: String(offset),
  });
  if (search) params.set("search", search);
  if (categoryId) params.set("category_id", categoryId);
  return request(`/products?${params.toString()}`, options);
}

export function getProduct(productIdOrSlug, options) {
  return request(
    `/products/${encodeURIComponent(productIdOrSlug)}`,
    options,
  );
}

export function getCustomerMe(options) {
  return request("/customer-auth/me", options);
}

export function registerCustomer(body, options) {
  return request("/customer-auth/register", {
    ...options,
    method: "POST",
    body,
  });
}

export function loginCustomer(body, options) {
  return request("/customer-auth/login", {
    ...options,
    method: "POST",
    body,
  });
}

export function logoutCustomer(options) {
  return request("/customer-auth/logout", {
    ...options,
    method: "POST",
  });
}

export function getCustomerAddresses(options) {
  return request("/customer/addresses", options);
}

export function createCustomerAddress(body, options) {
  return request("/customer/addresses", {
    ...options,
    method: "POST",
    body,
  });
}

export function updateCustomerAddress(addressId, body, options) {
  return request(`/customer/addresses/${encodeURIComponent(addressId)}`, {
    ...options,
    method: "PATCH",
    body,
  });
}

export function deleteCustomerAddress(addressId, options) {
  return request(`/customer/addresses/${encodeURIComponent(addressId)}`, {
    ...options,
    method: "DELETE",
  });
}

export function validateCustomerPromo(body, options) {
  return request("/customer/promos/validate", {
    ...options,
    method: "POST",
    body,
  });
}

export function getCustomerOrders({ limit = 20, offset = 0 } = {}, options) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  return request(`/customer/orders?${params.toString()}`, options);
}

export function createCustomerOrder(body, options) {
  return request("/customer/orders", {
    ...options,
    method: "POST",
    body,
  });
}

export function cancelCustomerOrder(orderId, options) {
  return request(`/customer/orders/${encodeURIComponent(orderId)}/cancel`, {
    ...options,
    method: "POST",
  });
}
