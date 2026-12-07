'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard';
import type { Product } from '../lib/products';

export default function FeaturedProductsClient({ products, title = "Featured Products", embedded = false }: { products: Product[]; title?: string; embedded?: boolean }) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const amount = 240;
    scrollRef.current.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' });
  };

  return (
    <section className={embedded ? "mt-8 min-w-0" : "mx-auto max-w-6xl px-6 py-14"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
          {title}
        </h2>
        <Link
          href="/shop"
          className="flex items-center gap-1 text-sm font-medium"
          style={{ color: 'var(--color-brand)' }}
        >
          View All Products <ArrowRight size={14} />
        </Link>
      </div>

      {embedded && (
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" aria-label="Scroll recommended products left" onClick={() => scroll('left')} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DFE5DC] bg-white"><ChevronLeft size={20} /></button>
          <button type="button" aria-label="Scroll recommended products right" onClick={() => scroll('right')} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#DFE5DC] bg-white"><ChevronRight size={20} /></button>
        </div>
      )}
      <div className={embedded ? "relative mt-2" : "relative mt-8"}>
        {/* Prev/Next arrows */}
        {!embedded && <>
        <button
          aria-label="Scroll left"
          onClick={() => scroll('left')}
          className="absolute -left-4 top-1/3 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow lg:flex"
        >
          <ChevronLeft size={18} style={{ color: 'var(--color-ink)' }} />
        </button>
        <button
          aria-label="Scroll right"
          onClick={() => scroll('right')}
          className="absolute -right-4 top-1/3 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow lg:flex"
        >
          <ChevronRight size={18} style={{ color: 'var(--color-ink)' }} />
        </button>

        </>}
        {/* Scrollable product row */}
        <div ref={scrollRef} className={embedded ? "flex snap-x gap-4 overflow-x-auto scroll-smooth pb-3" : "flex gap-5 overflow-x-auto scroll-smooth pb-2"} style={embedded ? undefined : { scrollbarWidth: 'none' }} tabIndex={embedded ? 0 : undefined} aria-label={embedded ? "Recommended products, scroll horizontally" : undefined}>
          {products.map((product) => (
            <div key={product.id} className={embedded ? "w-[210px] shrink-0 snap-start sm:w-[240px]" : "w-40 shrink-0 sm:w-48"}>
              <ProductCard product={product} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}