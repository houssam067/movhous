import type { MetadataRoute } from "next";

/** What a phone needs to put the site on its home screen. It opens "/", which leads to the language in use. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MOVhous",
    short_name: "MOVhous",
    description: "Trailers, before the curtain rises.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#080808",
    theme_color: "#080808",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
