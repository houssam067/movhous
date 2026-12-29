import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const embedHosts = [
  "https://www.youtube-nocookie.com",
  "https://www.youtube.com",
  "https://vaplayer.ru",
  "https://vidsrc.io",
  "https://vidsrc.me",
  "https://embed.su",
  "https://vidsrc.cc",
  "https://vidsrc.net",
  "https://vidlink.pro",
  "https://yapgrid.com",
  "https://player.autoembed.app",
  "https://player.autoembed.cc",
  "https://player.smashy.stream",
  "https://multiembed.mov",
].join(" ");

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://www.youtube.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://image.tmdb.org",
  "media-src 'self' https://upload.wikimedia.org https://archive.org https://*.archive.org",
  "font-src 'self'",
  `connect-src 'self' https://upload.wikimedia.org${isDev ? " ws:" : ""}`,
  `frame-src ${embedHosts}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    root: import.meta.dirname,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  images: {
    loader: "custom",
    loaderFile: "./src/frontend/lib/image-loader.ts",
    imageSizes: [92, 185, 342],
    deviceSizes: [500, 780, 1280, 1920],
  },
  async redirects() {
    return [
      // The site was in French once. Not permanent, so that browsers forget it if French returns.
      { source: "/fr", destination: "/en", permanent: false },
      { source: "/fr/:path*", destination: "/en/:path*", permanent: false },
      { source: "/:lang(en|ar)/tv/:id/season/:number/episode/:episode", destination: "/:lang/tv/:id", permanent: false },
      { source: "/:lang(en|ar)/watchlist", destination: "/:lang/my-list", permanent: true },
      { source: "/:lang(en|ar)/moods/light-funny", destination: "/:lang/moods/comedy-night", permanent: true },
      { source: "/:lang(en|ar)/moods/scary-night", destination: "/:lang/moods/horror-night", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
