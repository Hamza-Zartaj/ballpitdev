// Demo mode needs the flag and no Firebase Admin credentials, so it can't expose a real deployment.
const isDemoMode =
  process.env.NEXT_PUBLIC_PORTFOLIO_MODE === "true" &&
  !process.env.FIREBASE_ADMIN_SDK_KEY &&
  !process.env.FIREBASE_ADMIN_PRIVATE_KEY;

const nextConfig = {
  env: { DEMO_MODE: String(isDemoMode) },
  reactStrictMode: true,
  compress: true,
  productionBrowserSourceMaps: false,

  onDemandEntries: {
    maxInactiveAge: 60 * 1000,
    pagesBufferLength: 5,
  },

  experimental: {
    optimizePackageImports: ["framer-motion"],
  },

  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2592000,
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
