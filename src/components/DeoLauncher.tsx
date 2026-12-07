"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import ChatWidget from "./ChatWidget";

export default function DeoLauncher() {
  const path = usePathname();

  const [open, setOpen] = useState(false);
  const [hintPage, setHintPage] = useState("");
  const [bottom, setBottom] = useState(16);

  // Pages that display the automatic welcome popup.
  const welcomeAllowed =
    path === "/" ||
    path === "/shop" ||
    path === "/blog" ||
    path.startsWith("/blog/") ||
    path === "/contact";

  // Hide Deo on private and checkout pages.
  const hidden =
    path === "/admin" ||
    path.startsWith("/admin/") ||
    path === "/checkout" ||
    path.startsWith("/checkout/") ||
    path === "/account" ||
    path.startsWith("/account/") ||
    path === "/chat-test";

  // Automatically display welcome message.
  useEffect(() => {
    if (hidden || !welcomeAllowed) return;

    const timer = window.setTimeout(() => {
      setHintPage(path);
    }, 4000);

    return () => {
      window.clearTimeout(timer);
      setHintPage("");
    };
  }, [path, hidden, welcomeAllowed]);

  // Keep Deo above the footer.
  useEffect(() => {
    if (hidden) return;

    function updatePosition() {
      const footer = document.querySelector("footer");

      if (!footer) {
        setBottom(16);
        return;
      }

      const footerTop = footer.getBoundingClientRect().top;

      const offset = window.innerHeight - footerTop + 12;

      setBottom(Math.max(16, Math.min(window.innerHeight - 120, offset)));
    }

    updatePosition();

    window.addEventListener("scroll", updatePosition, {
      passive: true,
    });

    window.addEventListener("resize", updatePosition);

    return () => {
      window.removeEventListener("scroll", updatePosition);

      window.removeEventListener("resize", updatePosition);
    };
  }, [hidden, path]);

  // Close the welcome message.
  function dismissWelcome() {
    setHintPage("");
  }

  // Open or close the chat window.
  function toggleChat() {
    dismissWelcome();
    setOpen((previous) => !previous);
  }

  if (hidden) return null;

  const showWelcome = welcomeAllowed && hintPage === path && !open;

  return (
    <aside
      style={{
        bottom: open ? 16 : bottom,
      }}
      className="pointer-events-none fixed right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col items-end gap-2"
    >
      {/* Chat window */}
      <div hidden={!open} className="pointer-events-auto w-full">
        <ChatWidget />
      </div>

      {/* Automatic welcome popup */}
      {showWelcome && (
        <div
          role="status"
          className="pointer-events-auto relative max-w-64 rounded-xl border border-[#A4B99B] bg-white p-4 shadow-[0_4px_14px_#B9D0AF]"
        >
          <div className="flex items-center justify-between gap-3">
            <strong className="text-sm font-semibold text-[#285B40]">
              Hi! I&apos;m Deo 🌿
            </strong>

            <button
              type="button"
              aria-label="Dismiss welcome message"
              onClick={dismissWelcome}
              className="flex size-7 items-center justify-center rounded-full border-0 bg-transparent text-lg text-[#52654D] hover:bg-[#EDF3E7]"
            >
              ×
            </button>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-[#52654D]">
            Need help finding the right products? I&apos;m here to help!
          </p>

          <button
            type="button"
            onClick={toggleChat}
            className="mt-3 rounded-md border border-[#285B40] bg-transparent px-3 py-2 text-xs font-medium text-[#285B40] transition-colors hover:bg-[#EDF3E7] active:bg-[#285B40] active:text-white"
          >
            Let&apos;s Chat
          </button>
        </div>
      )}

      {/* Circular Deo launcher */}
      <button
        type="button"
        aria-label={open ? "Close Deo" : "Open Deo"}
        aria-expanded={open}
        onClick={toggleChat}
        style={{
          border: "none",
          background: "transparent",
          padding: 0,
          boxShadow: "none",
        }}
        className="group pointer-events-auto flex flex-col items-center gap-1 outline-none focus-visible:outline-none"
      >
        {/* Circular avatar frame */}
        <span
          className={`flex size-[56px] items-center justify-center rounded-full border border-[#80A47A] shadow-[0_3px_10px_#B9D0AF] transition-all duration-200 group-hover:scale-105 group-hover:bg-[#DCEBD4] group-active:scale-95 group-active:bg-[#B9D0AF] group-focus-visible:ring-2 group-focus-visible:ring-[#285B40] ${
            open ? "bg-[#B9D0AF]" : "bg-[#EDF5E9]"
          }`}
        >
          <Image
            src="/deo-avatar.svg"
            alt=""
            width={44}
            height={44}
            unoptimized
          />
        </span>

        {/* Deo name outside the circle */}
        <span className="text-sm font-semibold italic text-[#285B40]">Deo</span>
      </button>
    </aside>
  );
}
