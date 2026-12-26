export const INITIAL_PRODUCTS = [
  {
    id: 1,
    name: "Royal Basmati Rice (5 kg)",
    category: "Grocery",
    sku: "GRC-RICE-05",
    price: 649,
    stock_quantity: 28,
    min_stock_threshold: 10,
    variants: ["5 kg", "10 kg"],
    images: ["/images/rice-1.jpg", "/images/rice-2.jpg"],
    description: "Aged long-grain aromatic basmati rice ideal for everyday meals.",
    is_active: true,
  },
  {
    id: 2,
    name: "Cold-Pressed Groundnut Oil",
    category: "Grocery",
    sku: "GRC-OIL-01",
    price: 390,
    stock_quantity: 5,
    min_stock_threshold: 8,
    variants: ["1 L", "2 L"],
    images: ["/images/oil-1.jpg", "/images/oil-2.jpg"],
    description: "Unrefined wood-pressed cooking oil rich in natural aroma.",
    is_active: true,
  },
  {
    id: 3,
    name: "Noise-Canceling Earbuds",
    category: "Electronics",
    sku: "ELC-BUDS-02",
    price: 1999,
    stock_quantity: 0,
    min_stock_threshold: 6,
    variants: ["Matte Black", "Frost White"],
    images: ["/images/buds-1.jpg", "/images/buds-2.jpg"],
    description: "Low-latency wireless earbuds with USB-C fast charging.",
    is_active: true,
  },
  {
    id: 4,
    name: "Organic Whole Wheat Atta",
    category: "Grocery",
    sku: "GRC-ATTA-10",
    price: 480,
    stock_quantity: 14,
    min_stock_threshold: 12,
    variants: ["5 kg", "10 kg"],
    images: ["/images/atta-1.jpg", "/images/atta-2.jpg"],
    description: "Stone-ground whole wheat flour packed fresh.",
    is_active: true,
  },
];

export function getStockBadge(stock, minThreshold) {
  if (stock <= 0) {
    return { label: "Out of Stock", className: "bg-red-100 text-red-700" };
  }
  if (stock <= minThreshold) {
    return { label: `Only ${stock} left`, className: "bg-amber-100 text-amber-800" };
  }
  return { label: "In Stock", className: "bg-emerald-100 text-emerald-700" };
}