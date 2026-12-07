import Link from "next/link";
import {
  FaPhoneVolume,
  FaRegEnvelope,
  FaLocationDot,
  FaFacebookF,
  FaInstagram,
  FaWhatsapp,
  FaTiktok,
} from "react-icons/fa6";

import { CARD_PAYMENTS_ENABLED } from "@/lib/features";

// ========================================
// FOOTER LINK TYPES
// ========================================

type FooterLink = {
  label: string;
  href: string;
  enabled: boolean;
};

// ========================================
// QUICK LINKS
// ========================================

const quickLinks: FooterLink[] = [
  {
    label: "Shop All",
    href: "/shop",
    enabled: true,
  },
  {
    label: "Categories",
    href: "/shop",
    enabled: true,
  },
  {
    label: "About Us",
    href: "/about",
    enabled: true,
  },
  {
    label: "Blogs",
    href: "/blog",
    enabled: true,
  },
  {
    label: "Contact Us",
    href: "/contact",
    enabled: true,
  },
  {
    label: "FAQ",
    href: "/faq",
    enabled: true,
  },
];

// ========================================
// CUSTOMER SERVICE LINKS
// ========================================

const customerLinks: FooterLink[] = [
  {
    label: "My Account",
    href: "/account",
    enabled: true,
  },
  {
    label: "Order Tracking",
    href: "/track-order",
    enabled: true,
  },
  {
    label: "Returns & Refunds",
    href: "/returns",
    enabled: true,
  },
  {
    label: "Shipping Policy",
    href: "/shipping",
    enabled: true,
  },
  {
    label: "Terms & Conditions",
    href: "/terms",
    enabled: true,
  },
  {
    label: "Privacy Policy",
    href: "/privacy",
    enabled: true,
  },
];

// ========================================
// PRODUCT CATEGORY LINKS
// ========================================

const categoryLinks: FooterLink[] = [
  {
    label: "Herbal Capsules",
    href: "/shop?category=Capsules",
    enabled: true,
  },
  {
    label: "Herbal Tea Bags",
    href: "/shop?category=Tea",
    enabled: true,
  },
  {
    label: "Nutrition Products",
    href: "/shop?category=Nutrition",
    enabled: true,
  },
  {
    label: "Kitchen Essentials",
    href: "/shop?category=Kitchen%20Essentials",
    enabled: true,
  },
  {
    label: "Others",
    href: "/shop?category=Others",
    enabled: true,
  },
  {
    label: "Bundles & Offers",
    href: "/offers",
    enabled: true,
  },
];

// ========================================
// SOCIAL MEDIA CONFIGURATION
// ========================================

const socialLinks = [
  {
    label: "Facebook",
    href: "https://facebook.com/deorafamily",
    icon: FaFacebookF,
    enabled: true,
  },
  {
    label: "WhatsApp",
    href: "https://wa.me/94775769353",
    icon: FaWhatsapp,
    enabled: true,
  },
  {
    label: "Instagram",
    href: "",
    icon: FaInstagram,
    enabled: false,
  },
  {
    label: "TikTok",
    href: "",
    icon: FaTiktok,
    enabled: false,
  },
];

// ========================================
// SHARED STYLES
// ========================================

const headingClass =
  "mb-4 text-[13px] font-semibold uppercase tracking-wide text-white";

const linkClass =
  "transition-colors duration-200 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-4";

const socialClass =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/30 text-sm sm:h-9 sm:w-9";

// ========================================
// REUSABLE FOOTER LINK GROUP
// ========================================

function FooterLinkGroup({
  title,
  links,
}: {
  title: string;
  links: FooterLink[];
}) {
  return (
    <div className="min-w-0">
      <h2 className={headingClass}>{title}</h2>

      <ul className="space-y-2.5 text-[13px] leading-relaxed text-white/90">
        {links.map((link) => (
          <li key={link.label}>
            {link.enabled ? (
              <Link href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ) : (
              <span
                aria-disabled="true"
                title="Coming soon"
                className="cursor-default text-white/65"
              >
                {link.label}

                <span className="sr-only"> (Coming soon)</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ========================================
// MAIN FOOTER COMPONENT
// ========================================

export default function Footer() {
  return (
    <footer
      className="w-full px-4 pt-8 text-white sm:px-6 md:px-8 lg:px-10"
      style={{
        background: "var(--color-brand-dark)",
      }}
    >
      <div className="mx-auto max-w-7xl">
        {/* RESPONSIVE FOOTER GRID */}

        <div
          className="
            grid
            grid-cols-1
            items-start
            gap-x-5
            gap-y-8
            min-[360px]:grid-cols-2
            md:gap-x-10
            md:gap-y-10
            xl:grid-cols-[1fr_1fr_1fr_1.3fr]
            xl:gap-x-8
          "
        >
          {/* QUICK LINKS */}

          <FooterLinkGroup title="Quick Links" links={quickLinks} />

          {/* CUSTOMER SERVICE */}

          <FooterLinkGroup title="Customer Service" links={customerLinks} />

          {/* PRODUCT CATEGORIES */}

          <FooterLinkGroup title="Categories" links={categoryLinks} />

          {/* CONTACT INFORMATION */}

          <div className="min-w-0">
            <h2 className={headingClass}>Contact Us</h2>

            <ul className="space-y-3 text-[13px] leading-relaxed text-white/90">
              {/* PHONE NUMBER */}

              <li className="flex items-start gap-2">
                <FaPhoneVolume className="mt-1 shrink-0" aria-hidden="true" />

                <a href="tel:+94775769353" className={linkClass}>
                  +94 77 576 9353
                </a>
              </li>

              {/* EMAIL ADDRESS */}

              <li className="flex min-w-0 items-start gap-2">
                <FaRegEnvelope className="mt-1 shrink-0" aria-hidden="true" />

                <a
                  href="mailto:hello.deoradryfoods@gmail.com"
                  className={`min-w-0 break-all ${linkClass}`}
                >
                  hello.deoradryfoods@gmail.com
                </a>
              </li>

              {/* BUSINESS ADDRESS */}

              <li className="flex min-w-0 items-start gap-2">
                <FaLocationDot className="mt-1 shrink-0" aria-hidden="true" />

                <address className="min-w-0 break-words not-italic">
                  159/2, In front of camp, Kumbuka North, Gonapala, 12410, Sri
                  Lanka{" "}
                  <span role="img" aria-label="Sri Lankan flag">
                    🇱🇰
                  </span>
                </address>
              </li>
            </ul>

            {/* SOCIAL MEDIA ICONS */}

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {socialLinks.map((social) => {
                const Icon = social.icon;

                return social.enabled ? (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    title={social.label}
                    className={`${socialClass} transition-colors duration-200 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2`}
                  >
                    <Icon aria-hidden="true" />
                  </a>
                ) : (
                  <span
                    key={social.label}
                    aria-disabled="true"
                    aria-label={`${social.label} - Coming soon`}
                    title={`${social.label} - Coming soon`}
                    className={`${socialClass} cursor-default opacity-60`}
                  >
                    <Icon aria-hidden="true" />
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* PAYMENT INFORMATION */}

        <div
          className="
            mt-8
            flex
            flex-wrap
            items-center
            justify-center
            gap-x-5
            gap-y-2
            border-t
            border-white/20
            py-4
            text-center
            text-xs
            text-white/80
          "
        >
          <span>Cash on Delivery</span>

          <span>Bank Transfer</span>

          <span>WhatsApp Orders</span>

          {CARD_PAYMENTS_ENABLED && <span>PayHere - Sandbox</span>}
        </div>

        {/* COPYRIGHT SECTION */}

        <div className="border-t border-white/20 py-4 text-center text-xs leading-relaxed text-white/80">
          <p>&copy; {new Date().getFullYear()} DEORA. All Rights Reserved.</p>
        </div>
      </div>
    </footer>
  );
}
