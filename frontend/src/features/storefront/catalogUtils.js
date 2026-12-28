export function getStockBadge(stock, minThreshold) {
  if (stock <= 0) {
    return { label: "Out of Stock", className: "bg-red-100 text-red-700" };
  }
  if (stock <= minThreshold) {
    return {
      label: `Only ${stock} left`,
      className: "bg-amber-100 text-amber-800",
    };
  }
  return { label: "In Stock", className: "bg-emerald-100 text-emerald-700" };
}
