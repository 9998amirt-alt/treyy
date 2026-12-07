/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverActions: {
      // Covers and media go through a server action; the default 1 MB limit
      // rejected any real photo before the action ran. The storage action
      // itself still enforces a 10 MB cap per file.
      bodySizeLimit: "12mb",
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "files.edgestore.dev",
      },
      {
        // Supabase Storage signed URLs (private `documents` bucket).
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/**",
      },
    ],
  },
};

export default nextConfig;
