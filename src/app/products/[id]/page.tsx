import ProductReviewPanel from "@/components/ProductReviewPanel";
import { publicReviews, reviewSummary } from "@/lib/reviews";
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Star, ChevronRight, Package, Truck } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { withDbReadRetry } from '@/lib/db-resilience';
import { getProductOverview } from '@/lib/product-overview';
import { getProductByIdFromDb, getRelatedProducts } from '../../../lib/product-queries';
import FeaturedProductsClient from '../../../components/FeaturedProductsClient';
import ProductQuantitySelector from '../../../components/ProductQuantitySelector';
import ProductImageGallery from '../../../components/ProductImageGallery';
import ProductDetailsTabs from '../../../components/ProductDetailsTabs';
import { isGoogleTranslationEnabled } from '@/lib/google-translation-enabled';

export const dynamic = 'force-dynamic';

function formatPrice(value: number): string {
  return `Rs. ${value.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

type Params = Promise<{ id: string }>;

export default async function ProductDetailsPage({ params }: { params: Params }) {
  const { id } = await params;
  const product = await getProductByIdFromDb(id);

  if (!product) {
    notFound();
  }

  const [reviews, summary, relatedProducts, stock] = await Promise.all([
    publicReviews(product.id),
    reviewSummary(product.id),
    getRelatedProducts(product.id, 12, product.category),
    withDbReadRetry(() => prisma.inventory.findUnique({
      where: { productId: product.id },
      select: { quantity: true },
    })).then(row => row?.quantity ?? 0).catch(() => null),
  ]);
  const overview = getProductOverview(product.description, product.ingredients);

  const galleryImages =
    product.images && product.images.length > 0
      ? product.images
      : product.image
      ? [product.image]
      : [];

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex items-center gap-1 text-sm" style={{ color: 'var(--color-muted)' }}>
        <Link href="/">Home</Link>
        <ChevronRight size={14} />
        <Link href="/shop">Shop</Link>
        <ChevronRight size={14} />
        <span style={{ color: 'var(--color-ink)' }}>{product.name}</span>
      </div>

      <div className="mt-6 grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] lg:gap-10">
        <div className="min-w-0 self-start">
          <ProductImageGallery images={galleryImages} productName={product.name} />
        </div>

        <div className="min-w-0">
          {product.category && (
            <span
              className="text-xs font-semibold uppercase tracking-wide"
              style={{ color: 'var(--color-brand)' }}
            >
              {product.category}
            </span>
          )}

          <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl" style={{ color: 'var(--color-ink)' }}>
            {product.name}
          </h1>

          {summary.count > 0 ? (
            <div className="mt-2 flex items-center gap-1">
              <Star size={14} fill="var(--color-secondary)" style={{ color: 'var(--color-secondary)' }} />
              <span className="text-sm" style={{ color: 'var(--color-muted)' }}>
                {summary.average.toFixed(1)} ({summary.count} reviews)
              </span>
            </div>
          ) : null}

          <p className="mt-3 flex items-center gap-2 text-sm font-medium" style={{ color: stock === null ? 'var(--color-muted)' : stock > 0 ? '#285B40' : '#9A3412' }}>
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-current" />
            {stock === null ? "Availability temporarily unavailable" : stock > 0 ? "In stock" : "Out of stock"}
          </p>

          <p className="mt-3 text-3xl font-bold" style={{ color: 'var(--color-ink)' }}>
            {formatPrice(product.price)}
          </p>

          {overview.summary && <p className="mt-4 text-base leading-7" style={{ color: 'var(--color-muted)' }}>{overview.summary}</p>}
          {overview.packSize && (
            <div className="mt-5 flex items-center gap-3 border-y py-3 text-sm font-medium" style={{ borderColor: 'var(--color-line)', color: 'var(--color-ink)' }}>
              <Package size={20} aria-hidden="true" />
              <span>{overview.packSize}</span>
            </div>
          )}

          <div className="mt-5">
            {stock !== null && stock > 0 ? <ProductQuantitySelector product={product} /> : (
              <p className="rounded-md border border-[#DCE5D9] bg-white p-3 text-sm" role="status">
                {stock === null ? "Please refresh to check availability before ordering." : "This product is currently out of stock."}
              </p>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm" style={{ color: 'var(--color-muted)' }}>
            <Link href="/shipping" className="inline-flex items-center gap-2 hover:underline"><Truck size={20} aria-hidden="true" /> Islandwide delivery</Link>
            <a href="#product-information" className="font-medium text-[#285B40] underline underline-offset-2">View product information</a>
          </div>
        </div>
      </div>

      <ProductDetailsTabs
        description={product.description}
        ingredients={product.ingredients}
        usage={product.usage}
        safetyInformation={product.safetyInformation}
        storageInstructions={product.storageInstructions}
        productId={product.id}
        translationEnabled={isGoogleTranslationEnabled()}
      />

      <section aria-labelledby="customer-reviews-heading" className="relative mt-8 rounded-xl bg-white p-4 sm:p-5">
        <ProductReviewPanel key={product.id} productId={product.id} count={summary.count} average={summary.average} />
        {reviews.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Customer review list">
            {reviews.map(r => (
              <article key={r.id} className="min-w-0 space-y-2 rounded-lg border border-gray-200 p-3">
                <p className="text-sm font-semibold">{r.name} {r.verified && <span className="text-xs text-[#20583B]">Verified purchase</span>}</p>
                <p className="text-amber-600" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5-r.rating)}</p>
                <p className="break-words text-sm">{r.quote}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      {relatedProducts.length > 0 && (
        <FeaturedProductsClient products={relatedProducts} title="You May Also Like" embedded />
      )}
    </div>
  );
}