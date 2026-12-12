
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,

  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "uqfuegkcpdxgsayymrkv.supabase.co",
        pathname: "/storage/v1/object/public/dev-product-images/**",
      },
      {
        protocol: "https",
        hostname: "uqfuegkcpdxgsayymrkv.supabase.co",
        pathname: "/storage/v1/object/public/product-images/**",
      },
    ],
  },
};

export default nextConfig;
