"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  ShoppingBag,
  Box,
  Layers,
  Star,
  BookOpen,
  Tag,
  Mail,
  Truck,
  Menu,
  X,
  LogOut,
  ArrowUpRight,
} from "lucide-react";

const groups = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", href: "/admin", icon: LayoutDashboard },
      { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
      { label: "Products", href: "/admin/products", icon: Box },
      { label: "Inventory", href: "/admin/inventory", icon: Layers },
    ],
  },
  {
    label: "Store management",
    items: [
      { label: "Reviews", href: "/admin/reviews", icon: Star },
      { label: "Blog", href: "/admin/blog", icon: BookOpen },
      { label: "Promotions", href: "/admin/promotions", icon: Tag },
      { label: "Newsletter", href: "/admin/newsletter", icon: Mail },
      { label: "Shipping", href: "/admin/shipping", icon: Truck },
    ],
  },
];

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setError("");
    setSigningOut(true);
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("Sign out failed");
      // A full navigation discards the old client-side router and auth state.
      window.location.replace("/admin/login");
    } catch {
      setError("Unable to sign out. Please try again.");
      setSigningOut(false);
    }
  }

  const navigation = (
    <>
      {groups.map((group) => (
        <div key={group.label} className="space-y-1">
          <p className="mb-3 px-3 text-[11px] font-semibold uppercase tracking-[0.13em] text-[#A9C1B4]">
            {group.label}
          </p>
          {group.items.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href ||
              (href !== "/admin" && pathname.startsWith(href + "/"));
            return (
              <Link
                key={href}
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DCEBDB] " +
                  (active
                    ? "bg-[#365F4F] text-white shadow-sm"
                    : "text-[#D5E3DB] hover:bg-white/10 hover:text-white")
                }
              >
                <Icon size={19} aria-hidden="true" />
                {label}
                {active && (
                  <span
                    className="ml-auto h-1.5 w-1.5 rounded-full bg-[#D9E9B5]"
                    aria-hidden="true"
                  />
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </>
  );

  return (
    <div className="min-h-screen bg-[#F4F7F5] text-[#1E3028] lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside
        className="sticky top-0 hidden h-screen flex-col gap-8 overflow-y-auto bg-[#173C31] p-5 lg:flex"
        aria-label="Admin sidebar"
      >
        <Link
          href="/admin"
          className="flex flex-col items-center gap-2 border-b border-white/15 pb-4 pt-1"
        >
          <div className="aspect-[1774/700] w-[156px] overflow-hidden">
            <Image
              src="/deora-logo-monochrome.png"
              alt="Deora"
              width={156}
              height={78}
              className="block h-auto w-full brightness-0 invert"
            />
          </div>

          <span className="text-[11px] font-medium uppercase tracking-widest text-[#B7CFC1]">
            Admin Console
          </span>
        </Link>
        <nav aria-label="Admin navigation" className="flex-1 space-y-8">
          {navigation}
        </nav>
        <div className="border-t border-white/15 pt-4">
          <Link
            href="/"
            className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-[#D5E3DB] hover:bg-white/10"
          >
            <ArrowUpRight size={18} aria-hidden="true" /> View storefront
          </Link>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-[#DFE7E1] bg-white">
          <div className="flex min-h-[68px] items-center justify-between gap-3 px-4 sm:px-7 lg:px-9">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#DFE7E1] text-[#173C31] lg:hidden"
                aria-expanded={open}
                aria-controls="admin-mobile-navigation"
                aria-label={
                  open ? "Close admin navigation" : "Open admin navigation"
                }
                onClick={() => setOpen(!open)}
              >
                {open ? <X size={22} /> : <Menu size={22} />}
              </button>
              <Link
                href="/admin"
                className="font-display font-semibold text-[#173C31] lg:hidden"
                prefetch={false}
              >
                deora.
              </Link>
              <span className="hidden text-sm font-semibold text-[#4C6457] lg:inline">
                Deora management
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <div className="hidden items-center gap-2 sm:flex">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E0EDE4] text-xs font-bold text-[#20583B]"
                  aria-hidden="true"
                >
                  A
                </span>
                <span className="text-sm font-medium text-[#263D30]">
                  Administrator
                </span>
              </div>
              <button
                type="button"
                disabled={signingOut}
                onClick={signOut}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#DAE4DC] px-3 text-sm font-semibold text-[#24563F] hover:bg-[#EFF5F0] disabled:opacity-60"
              >
                <LogOut size={16} aria-hidden="true" />
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </div>
          </div>
          {error && (
            <p
              role="alert"
              className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-800"
            >
              {error}
            </p>
          )}
          {open && (
            <nav
              id="admin-mobile-navigation"
              aria-label="Admin mobile navigation"
              className="max-h-[75vh] space-y-6 overflow-y-auto bg-[#173C31] p-4 lg:hidden"
            >
              {navigation}
              <Link
                href="/"
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white"
              >
                <ArrowUpRight size={18} aria-hidden="true" /> View storefront
              </Link>
            </nav>
          )}
        </header>
        <div id="admin-content" className="min-w-0">
          {children}
        </div>
      </div>
    </div>
  );
}
