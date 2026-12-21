'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Minus, Plus, Trash2, ArrowRight, ShoppingCart } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useShippingConfig } from '@/hooks/useShippingConfig';

function formatPrice(value: number): string {
  return `Rs. ${value.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CartPage() {
  const { items, removeItem, updateQuantity, totalPrice, ready } = useCart();
  const { config, error: shippingError } = useShippingConfig();

  // Wait until the saved cart is loaded, so "empty cart" does not flash
  if (!ready) return null;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-20 text-center">
        <ShoppingCart size={48} className="mx-auto" style={{ color: 'var(--color-muted)' }} />
        <h1 className="mt-4 font-display text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>
          Your cart is empty
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--color-muted)' }}>
          Looks like you haven&apos;t added anything to your cart yet.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-md px-6 py-3 text-sm font-semibold text-white"
          style={{ background: 'var(--color-brand)' }}
        >
          Continue Shopping <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="font-display text-2xl font-bold" style={{ color: 'var(--color-ink)' }}>
        Shopping Cart
      </h1>
      <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
        {items.length} {items.length === 1 ? 'item' : 'items'} in your cart
      </p>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_360px]">
        {/* Cart items list */}
        <div className="flex flex-col gap-4">
          {items.map(({ product, quantity }) => (
            <div
              key={product.id}
              className="flex flex-wrap items-center gap-4 rounded-lg border p-4 sm:flex-nowrap max-[450px]:relative max-[450px]:grid max-[450px]:grid-cols-4 max-[450px]:gap-3 max-[450px]:p-3"
              style={{ borderColor: 'var(--color-line)' }}
            >
              {/* Image */}
              <div
                className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md max-[450px]:col-start-1 max-[450px]:row-start-1 max-[450px]:aspect-square max-[450px]:h-auto max-[450px]:w-full max-[450px]:max-w-20"
                style={{ background: 'var(--color-surface)' }}
              >
                {product.image ? (
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    sizes="80px"
                    className="object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                      Image
                    </span>
                  </div>
                )}
              </div>

              {/* Name + price */}
              <div className="min-w-0 flex-1 max-[450px]:col-span-3 max-[450px]:col-start-2 max-[450px]:row-start-1 max-[450px]:pr-9">
                <Link
                  href={`/products/${product.id}`}
                  className="line-clamp-2 text-sm font-medium max-[450px]:line-clamp-none max-[450px]:break-words"
                  style={{ color: 'var(--color-ink)' }}
                >
                  {product.name}
                </Link>
                <p className="mt-1 text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                  {formatPrice(product.price)}
                </p>
              </div>

              {/* Quantity controls */}
              <div
                className="flex items-center overflow-hidden rounded-md border max-[450px]:col-span-2 max-[450px]:col-start-1 max-[450px]:row-start-2 max-[450px]:w-fit max-[450px]:max-w-full"
                style={{ borderColor: 'var(--color-line)' }}
              >
                <button
                  aria-label="Decrease quantity"
                  onClick={() => updateQuantity(product.id, quantity - 1)}
                  className="flex h-8 w-8 items-center justify-center"
                  style={{ color: 'var(--color-ink)' }}
                >
                  <Minus size={14} />
                </button>
                <span
                  className="flex h-8 w-10 items-center justify-center text-sm font-medium"
                  style={{ color: 'var(--color-ink)' }}
                >
                  {quantity}
                </span>
                <button
                  aria-label="Increase quantity"
                  onClick={() => updateQuantity(product.id, quantity + 1)}
                  className="flex h-8 w-8 items-center justify-center"
                  style={{ color: 'var(--color-ink)' }}
                >
                  <Plus size={14} />
                </button>
              </div>

              {/* Line total */}
              <p
                className="w-28 text-right text-sm font-semibold max-[450px]:col-span-2 max-[450px]:col-start-3 max-[450px]:row-start-2 max-[450px]:w-auto max-[450px]:min-w-0 max-[450px]:break-words"
                style={{ color: 'var(--color-ink)' }}
              >
                {formatPrice(product.price * quantity)}
              </p>

              {/* Remove button */}
              <button
                aria-label="Remove item"
                className="max-[450px]:absolute max-[450px]:right-2 max-[450px]:top-2 max-[450px]:flex max-[450px]:h-9 max-[450px]:w-9 max-[450px]:items-center max-[450px]:justify-center max-[450px]:rounded-md"
                onClick={() => removeItem(product.id)}
                style={{ color: 'var(--color-muted)' }}
              >
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </div>

        {/* Order summary */}
        <div className="h-fit rounded-lg border p-6" style={{ borderColor: 'var(--color-line)' }}>
          <h2 className="font-display text-lg font-bold" style={{ color: 'var(--color-ink)' }}>
            Order Summary
          </h2>
          <div className="mt-4 flex items-center justify-between text-sm">
            <span style={{ color: 'var(--color-muted)' }}>Subtotal</span>
            <span style={{ color: 'var(--color-ink)' }}>{formatPrice(totalPrice)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span style={{ color: 'var(--color-muted)' }}>Delivery</span>
            <span style={{ color: 'var(--color-ink)' }}>{config?.mode === "flat" ? formatPrice(config.flatFee) : shippingError ? "Unavailable" : "Calculated at checkout"}</span>
          </div>
          <div
            className="mt-4 flex items-center justify-between border-t pt-4 text-base font-bold"
            style={{ borderColor: 'var(--color-line)', color: 'var(--color-ink)' }}
          >
            <span>{config?.mode === "flat" ? "Total" : "Subtotal before delivery"}</span>
            <span>{formatPrice(totalPrice + (config?.mode === "flat" ? config.flatFee : 0))}</span>
          </div>
          <Link
            href="/checkout"
            className="mt-6 flex items-center justify-center gap-2 rounded-md py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
            style={{ background: 'var(--color-brand)' }}
          >
            Proceed to Checkout <ArrowRight size={16} />
          </Link>
          <Link
            href="/shop"
            className="mt-3 block text-center text-sm font-medium underline"
            style={{ color: 'var(--color-brand)' }}
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}