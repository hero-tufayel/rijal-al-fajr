import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rijal Al-Fajr — ফজর উপস্থিতি ও কমিউনিটি",
    short_name: "Rijal Al-Fajr",
    description:
      "Mosque Fajr prayer attendance PWA with 30s anti-screenshot QR, Adhan window, family check-in, and 40-day Roll of Honour.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#060d13",
    theme_color: "#059669",
    icons: [
      {
        src: "/icons/icon-192.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
