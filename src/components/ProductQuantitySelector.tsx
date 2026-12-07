"use client";

import { useState } from "react";
import { Minus, Plus, ShoppingCart, Check } from "lucide-react";
import type { Product } from "../lib/products";
import { useCart } from "../context/CartContext";
import BuyNowButton from "./BuyNowButton";

export default function ProductQuantitySelector({
  product,
}: {
  product: Product;
}) {
  const { addItem } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const decrease = () => setQuantity((q) => Math.max(1, q - 1));
  const increase = () => setQuantity((q) => q + 1);

  const handleAddToCart = () => {
    addItem(product, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <div className="flex flex-wrap items-center gap-3 max-[400px]:grid max-[400px]:grid-cols-2 max-[400px]:items-stretch">
      <div
        className="flex items-center overflow-hidden rounded-md border max-[400px]:col-span-2 max-[400px]:w-fit"
        style={{ borderColor: "var(--color-line)" }}
      >
        <button
          aria-label="Decrease quantity"
          onClick={decrease}
          className="flex h-10 w-10 items-center justify-center"
          style={{ color: "var(--color-ink)" }}
        >
          <Minus size={16} />
        </button>
        <span
          className="flex h-10 w-12 items-center justify-center text-sm font-medium"
          style={{ color: "var(--color-ink)" }}
        >
          {quantity}
        </span>
        <button
          aria-label="Increase quantity"
          onClick={increase}
          className="flex h-10 w-10 items-center justify-center"
          style={{ color: "var(--color-ink)" }}
        >
          <Plus size={16} />
        </button>
      </div>

      <BuyNowButton
        product={product}
        quantity={quantity}
        className="flex-1 py-3 text-sm max-[400px]:min-h-11 max-[400px]:min-w-0 max-[400px]:whitespace-nowrap max-[400px]:px-2"
      />

      <button
        onClick={handleAddToCart}
        className="flex flex-1 items-center justify-center gap-2 rounded-md py-3 text-sm font-semibold transition-colors max-[400px]:min-h-11 max-[400px]:min-w-0 max-[400px]:gap-1.5 max-[400px]:whitespace-nowrap max-[400px]:px-2"
        style={{
          background: added ? "var(--color-brand)" : "transparent",
          color: added ? "#fff" : "var(--color-brand)",
          border: "1.5px solid var(--color-brand)",
        }}
      >
        {added ? (
          <>
            <Check size={16} className="max-[400px]:shrink-0" />
            Added to Cart
          </>
        ) : (
          <>
            <ShoppingCart size={16} className="max-[400px]:shrink-0" />
            Add to Cart
          </>
        )}
      </button>
    </div>
  );
}
