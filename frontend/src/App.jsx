import React, { useEffect, useRef, useState } from "react";
import { StorefrontApp } from "./features/storefront";

export default function App() {
  const [cartCount, setCartCount] = useState(0);
  const [notice, setNotice] = useState("");
  const timerRef = useRef(null);

  const showNotice = (message) => {
    setNotice(message);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setNotice(""), 2500);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleAddToCart = (item, qty) => {
    const added =
      typeof qty === "number"
        ? qty
        : typeof item?.quantity === "number"
          ? item.quantity
          : typeof item?.qty === "number"
            ? item.qty
            : 1;
    setCartCount((prev) => prev + added);
    const label = item?.name || item?.title || item?.product?.name || "Item";
    showNotice(`${label} (+${added}) added to cart (preview)`);
  };

  const handleBuyNow = (item) => {
    const label = item?.name || item?.title || item?.product?.name || "Item";
    showNotice(`Buy Now clicked for ${label} — checkout module pending`);
  };

  return (
    <>
      <StorefrontApp
        cartCount={cartCount}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onOpenCart={() =>
          showNotice(`Cart has ${cartCount} item(s) — checkout module pending`)
        }
        onOpenAccount={() => showNotice("Account module pending")}
      />

      {notice && (
        <div className="fixed right-4 bottom-4 z-50 rounded-lg bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg">
          {notice}
        </div>
      )}
    </>
  );
}
