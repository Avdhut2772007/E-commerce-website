const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1"
).replace(/\/+$/, "");

async function request(path, { signal } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
    signal,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.detail === "string") message = body.detail;
    } catch {
      // The response body may not be JSON.
    }
    throw new Error(message);
  }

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
