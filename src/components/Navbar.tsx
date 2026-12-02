
'use client';

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  Search,
  Heart,
  ShoppingCart,
  Menu,
  X,
} from 'lucide-react';
import AnnouncementBar from './AnnouncementBar';
import { useCart } from '../context/CartContext';
import AuthMenu from './AuthMenu';

type NavLink = {
  label: string;
  href: string;
};

const NAV_LINKS: NavLink[] = [
  { label: 'Home', href: '/' },
  { label: 'Shop', href: '/shop' },
  { label: 'About Us', href: '/about' },
  { label: 'Blog', href: '/blog' },
  { label: 'Contact', href: '/contact' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const lastScrollY = useRef(0);

  const router = useRouter();
  const pathname = usePathname();

  const { totalItems } = useCart();
  const cartCount = totalItems;

  // Mobile: hide on scroll down, show on scroll up.
  useEffect(() => {
    lastScrollY.current = Math.max(0, window.scrollY);

    const handleScroll = () => {
      const currentScrollY = Math.max(0, window.scrollY);

      // Desktop navbar remains sticky.
      if (window.matchMedia('(min-width: 1024px)').matches) {
        lastScrollY.current = currentScrollY;
        setHidden(false);
        return;
      }

      const difference =
        currentScrollY - lastScrollY.current;

      if (currentScrollY <= 50) {
        setHidden(false);
        lastScrollY.current = currentScrollY;
        return;
      }

      // Ignore small movements to prevent flickering.
      if (Math.abs(difference) < 10) {
        return;
      }

      if (difference > 0) {
        setHidden(true);
        setOpen(false);
      } else {
        setHidden(false);
      }

      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  function closeMenu() {
    setOpen(false);
    setHidden(false);
  }

  function isActiveLink(href: string) {
    if (href === '/') {
      return pathname === '/';
    }

    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    );
  }

  function handleSearch(e: FormEvent): void {
    e.preventDefault();

    const trimmed = searchQuery.trim();

    if (trimmed) {
      closeMenu();
      router.push(
        `/shop?q=${encodeURIComponent(trimmed)}`
      );
    }
  }

  return (
    <header
      className={`sticky top-0 z-50 transition-transform duration-300 ease-in-out motion-reduce:transition-none focus-within:translate-y-0 ${
        hidden && !open
          ? '-translate-y-full lg:translate-y-0'
          : 'translate-y-0'
      }`}
      style={{ background: 'var(--color-bg)' }}
    >
      <AnnouncementBar />

      {/* Main navbar */}
      <div
        className="border-b"
        style={{ borderColor: 'var(--color-line)' }}
      >
        <div className="mx-auto flex max-w-6xl items-center gap-8 py-1 pl-3 pr-6">

          {/* Logo */}
          <Link
            href="/"
            className="flex shrink-0 items-center"
            onClick={closeMenu}
          >
            <Image
              src="/deora-logo.jpeg"
              alt="Deora"
              width={115}
              height={30}
              priority
              style={{ mixBlendMode: 'multiply' }}
            />
          </Link>

          {/* Desktop navigation */}
          <div className="hidden flex-1 items-center gap-8 lg:flex">

            <nav className="flex shrink-0 items-center gap-8">
              {NAV_LINKS.map((link) => {
                const isActive = isActiveLink(link.href);

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={
                      isActive ? 'page' : undefined
                    }
                    className="group relative whitespace-nowrap pb-1 text-base"
                    style={{
                      color: isActive
                        ? 'var(--color-brand)'
                        : 'var(--color-ink)',
                      fontWeight: isActive ? 700 : 500,
                    }}
                  >
                    <span className="transition-colors duration-200 group-hover:text-(--color-brand)">
                      {link.label}
                    </span>

                    <span
                      className="absolute -bottom-0.5 left-0 h-0.5 w-full origin-left scale-x-0 transition-transform duration-200 group-hover:scale-x-100"
                      style={{
                        background: 'var(--color-brand)',
                      }}
                    />
                  </Link>
                );
              })}
            </nav>

            {/* Desktop search */}
            <form
              onSubmit={handleSearch}
              className="flex min-w-0 flex-1 items-center overflow-hidden rounded-full border px-5 py-2"
              style={{
                borderColor: 'var(--color-line)',
              }}
            >
              <input
                type="text"
                aria-label="Search products"
                value={searchQuery}
                onChange={(e) =>
                  setSearchQuery(e.target.value)
                }
                placeholder="Search products..."
                className="w-full min-w-0 text-base outline-none placeholder:text-(--color-muted)"
              />

              <button type="submit" aria-label="Search">
                <Search
                  size={18}
                  style={{
                    color: 'var(--color-muted)',
                  }}
                />
              </button>
            </form>

            {/* Desktop account, wishlist and cart */}
            <div className="flex shrink-0 items-center gap-5">

              <AuthMenu />

              <button
                type="button"
                aria-label="Wishlist"
                className="flex flex-col items-center gap-0.5 text-[11px]"
                style={{ color: 'var(--color-ink)' }}
              >
                <Heart size={20} />
                Wishlist
              </button>

              <Link
                href="/cart"
                aria-label="Cart"
                className="relative flex flex-col items-center gap-0.5 text-[11px]"
                style={{ color: 'var(--color-ink)' }}
              >
                <ShoppingCart size={20} />
                Cart

                {cartCount > 0 && (
                  <span
                    className="absolute -right-2 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                    style={{
                      background: 'var(--color-brand)',
                    }}
                  >
                    {cartCount}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* Mobile cart and hamburger */}
          <div className="ml-auto flex items-center gap-4 lg:hidden">

            <Link
              href="/cart"
              aria-label="Cart"
              onClick={closeMenu}
              className="relative"
              style={{ color: 'var(--color-ink)' }}
            >
              <ShoppingCart size={22} />

              {cartCount > 0 && (
                <span
                  className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold text-white"
                  style={{
                    background: 'var(--color-brand)',
                  }}
                >
                  {cartCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              aria-label={
                open ? 'Close menu' : 'Open menu'
              }
              aria-expanded={open}
              aria-controls="mobile-navigation"
              onClick={() => {
                setHidden(false);
                setOpen((v) => !v);
              }}
              style={{ color: 'var(--color-ink)' }}
            >
              {open ? (
                <X size={24} />
              ) : (
                <Menu size={24} />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {open && (
        <div
          id="mobile-navigation"
          className="border-b px-6 py-4 lg:hidden"
          style={{
            borderColor: 'var(--color-line)',
            background: 'var(--color-bg)',
          }}
        >

          {/* Mobile search */}
          <form
            onSubmit={handleSearch}
            className="mb-4 flex items-center overflow-hidden rounded-full border px-4 py-2"
            style={{
              borderColor: 'var(--color-line)',
            }}
          >
            <input
              type="text"
              aria-label="Search products"
              value={searchQuery}
              onChange={(e) =>
                setSearchQuery(e.target.value)
              }
              placeholder="Search products..."
              className="w-full text-sm outline-none placeholder:text-(--color-muted)"
            />

            <button type="submit" aria-label="Search">
              <Search
                size={16}
                style={{
                  color: 'var(--color-muted)',
                }}
              />
            </button>
          </form>

          {/* Mobile page links */}
          <nav className="flex flex-col gap-3">
            {NAV_LINKS.map((link) => {
              const isActive = isActiveLink(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={closeMenu}
                  aria-current={
                    isActive ? 'page' : undefined
                  }
                  className="text-sm"
                  style={{
                    color: isActive
                      ? 'var(--color-brand)'
                      : 'var(--color-ink)',
                    fontWeight: isActive ? 700 : 500,
                  }}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Mobile account and wishlist */}
          <div
            className="mt-3 flex items-center gap-6 border-t pt-3"
            style={{
              borderColor: 'var(--color-line)',
            }}
          >
            <AuthMenu />

            <button
              type="button"
              aria-label="Wishlist"
              className="flex items-center gap-2 text-sm"
              style={{
                color: 'var(--color-ink)',
              }}
            >
              <Heart size={18} />
              Wishlist
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
