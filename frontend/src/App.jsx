import React, { useEffect, useState } from "react";
import { StorefrontApp } from "./features/storefront";
import { AdminApp } from "./features/admin";

export default function App() {
  const [cartCount, setCartCount] = useState(0);
  const [pathname, setPathname] = useState(window.location.pathname);

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = (path) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setPathname(path);
  };

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return <AdminApp onNavigate={navigate} />;
  }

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