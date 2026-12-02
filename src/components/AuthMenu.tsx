
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  User,
  LogIn,
  UserPlus,
  Package,
  KeyRound,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function AuthMenuContent() {
  const { user, ready, logout } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onClick);

    return () => {
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const label = user ? user.name.split(" ")[0] : "Account";

  // Return to the current page after login
  const onAuthPage =
    pathname === "/login" || pathname === "/register";

  const next = onAuthPage
    ? ""
    : `?next=${encodeURIComponent(pathname)}`;

  const itemClass =
    "flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-gray-50";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
       className="flex flex-row items-center gap-2 text-sm outline-none lg:flex-col lg:gap-1 lg:text-xs"
        style={{ color: "var(--color-ink)" }}
      >
        <User size={20} />
        <span className="max-w-[120px] truncate lg:max-w-[72px]">
          {label}
        </span>
      </button>

      {open && ready && (
        <div
          role="menu"
          className="absolute bottom-full left-0 mb-2 z-50 w-56 max-h-[40dvh] overflow-y-auto rounded-lg border bg-white py-1 shadow-lg lg:bottom-auto lg:left-auto lg:right-0 lg:top-full lg:mb-0 lg:mt-3"
          style={{ borderColor: "var(--color-line)" }}
        >
          {user ? (
            <>
              <div
                className="border-b px-4 py-3"
                style={{ borderColor: "var(--color-line)" }}
              >
                <p
                  className="truncate text-sm font-semibold"
                  style={{ color: "var(--color-ink)" }}
                >
                  {user.name}
                </p>

                <p
                  className="truncate text-xs"
                  style={{ color: "var(--color-muted)" }}
                >
                  {user.email}
                </p>
              </div>

              <Link
                href="/account"
                className={itemClass}
                onClick={() => setOpen(false)}
                style={{ color: "var(--color-ink)" }}
              >
                <User size={16} /> My Account
              </Link>

              <Link
                href="/account"
                className={itemClass}
                onClick={() => setOpen(false)}
                style={{ color: "var(--color-ink)" }}
              >
                <Package size={16} /> My Orders
              </Link>

              <Link
                href="/account/change-password"
                className={itemClass}
                onClick={() => setOpen(false)}
                style={{ color: "var(--color-ink)" }}
              >
                <KeyRound size={16} /> Change Password
              </Link>

              <button
                type="button"
                onClick={logout}
                className={`${itemClass} border-t`}
                style={{
                  borderColor: "var(--color-line)",
                  color: "var(--color-muted)",
                }}
              >
                <LogOut size={16} /> Log Out
              </button>
            </>
          ) : (
            <>
              <Link
                href={`/login${next}`}
                className={itemClass}
                onClick={() => setOpen(false)}
                style={{ color: "var(--color-ink)" }}
              >
                <LogIn size={16} /> Log in
              </Link>

              <Link
                href={`/register${next}`}
                className={itemClass}
                onClick={() => setOpen(false)}
                style={{ color: "var(--color-ink)" }}
              >
                <UserPlus size={16} /> Register
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function AuthMenu() {
  const pathname = usePathname();

  return <AuthMenuContent key={pathname} />;
}
