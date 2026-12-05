import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: "autoUpdate",
    includeAssets: ["favicon.svg"],
    manifest: {
      name: "Magic Learning Academy", short_name: "Magic Academy",
      description: "Explore • Learn • Play • Achieve",
      theme_color: "#24115f", background_color: "#f5f2ff",
      display: "standalone", start_url: "/",
      icons: [{ src: "/pwa-192.svg", sizes: "192x192", type: "image/svg+xml" },
              { src: "/pwa-512.svg", sizes: "512x512", type: "image/svg+xml" }]
    },
    workbox: { navigateFallback: "/index.html", globPatterns: ["**/*.{js,css,html,svg,png,woff2}"] }
  })]
});