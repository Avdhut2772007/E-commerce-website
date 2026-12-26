import React, { useState } from "react";
import HomePage from "./HomePage";
import { INITIAL_PRODUCTS } from "./mockProducts";
import Navbar from "./Navbar";
import ProductDetailPage from "./ProductDetailPage";
import ProductListingPage from "./ProductListingPage";

export default function StorefrontApp({
  products = INITIAL_PRODUCTS,
  cartCount = 0,
  onAddToCart,
  onBuyNow,
  onOpenCart,
  onOpenAccount,
}) {
  const [view, setView] = useState("home");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProduct, setSelectedProduct] = useState(null);

  const categories = ["All", "Grocery", "Electronics"];

  const handleSelectProduct = (product) => {
    setSelectedProduct(product);
    setView("pdp");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        categories={categories}
        selectedCategory={selectedCategory}
        onCategoryChange={(cat) => {
          setSelectedCategory(cat);
          setView("plp");
        }}
        onSearch={(query) => {
          setSearchQuery(query);
          if (query && view === "home") setView("plp");
        }}
        onNavigate={(nextView) => setView(nextView)}
        cartCount={cartCount}
        onOpenCart={onOpenCart}
        onOpenAccount={onOpenAccount}
      />

      {view === "home" && (
        <HomePage
          onShopNow={() => {
            setSelectedCategory("All");
            setView("plp");
          }}
          onPickCategory={(cat) => {
            setSelectedCategory(cat);
            setView("plp");
          }}
        />
      )}

      {view === "plp" && (
        <ProductListingPage
          products={products}
          category={selectedCategory}
          searchQuery={searchQuery}
          onAddToCart={onAddToCart}
          onSelectProduct={handleSelectProduct}
        />
      )}

      {view === "pdp" && (
        <ProductDetailPage
          product={selectedProduct}
          onBack={() => setView("plp")}
          onAddToCart={onAddToCart}
          onBuyNow={onBuyNow}
        />
      )}
    </div>
  );
}