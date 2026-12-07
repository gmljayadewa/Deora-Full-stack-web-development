import Image from "next/image";
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

type Category = {
  slug: string;
  label: string;
  image: string;
  category: string; // must match a category name in the database
};

const CATEGORIES: Category[] = [
  { slug: 'herbal-capsules', label: 'Capsules', image: '/images/category/category-wellness.png', category: 'Capsules' },
  { slug: 'herbal-tea-bags', label: 'Tea', image: '/images/category/category-herbal-tea.png', category: 'Tea' },
  { slug: 'nutrition-products', label: 'Nutrition', image: '/images/category/category-nutrition.png', category: 'Nutrition' },
  { slug: 'kitchen-essentials', label: 'Kitchen Essentials', image: '/images/category/category-kitchen.png', category: 'Kitchen Essentials' },
  { slug: 'other', label: 'Others', image: '/images/category/category-other.jpg', category: 'Others' },
];

export default function ShopByCategory() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-14">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold" style={{ color: 'var(--color-ink)' }}>
          Shop By Category
        </h2>
        <Link
          href="/shop"
          className="flex items-center gap-1 text-sm font-medium"
          style={{ color: 'var(--color-brand)' }}
        >
          View All Categories <ArrowRight size={14} />
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        {CATEGORIES.map((cat) => (
          <Link
            key={cat.slug}
            href={`/shop?category=${encodeURIComponent(cat.category)}`}
            className="group block"
          >
            <div className="relative aspect-square w-full overflow-hidden rounded-lg" style={{ background: 'var(--color-surface)' }}>
              <Image src={cat.image} alt={cat.label} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw" className="object-cover" />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
                {cat.label}
              </span>
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white transition-transform group-hover:translate-x-1"
                style={{ background: 'var(--color-brand-dark)' }}
              >
                <ArrowRight size={14} />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}