import React, { useState } from "react";
import { StorefrontApp } from "./features/storefront";

export default function App() {
  const [cartCount, setCartCount] = useState(0);

  return (
    <StorefrontApp
      cartCount={cartCount}
      onAddToCart={({ qty }) => setCartCount((c) => c + qty)}
      onBuyNow={({ qty }) => setCartCount((c) => c + qty)}
      onOpenCart={() => alert(`Items in cart: ${cartCount}`)}
      onOpenAccount={() => alert("Account page coming soon")}
    />
  );
}