import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The screens used to have Spanish addresses: links already shared still work
  async redirects() {
    return [
      { source: "/contactos/:path*", destination: "/contacts/:path*", permanent: true },
      { source: "/identidad", destination: "/identity", permanent: true },
      { source: "/segmentos/nuevo", destination: "/segments/new", permanent: true },
      { source: "/segmentos/:path*", destination: "/segments/:path*", permanent: true },
      { source: "/calidad", destination: "/quality", permanent: true },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
