import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// GitHub Pages serves this project from a repository subpath.
// Keep local development at the domain root.
const base = process.env.GITHUB_ACTIONS === "true"
  ? "/MAGIC-LEARNING-ACADEMY/"
  : "/";

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Magic Learning Academy",
        short_name: "Magic Academy",
        description: "Explore • Learn • Play • Achieve",
        theme_color: "#24115f",
        background_color: "#f5f2ff",
        display: "standalone",
        start_url: base,
        scope: base
      }
    })
  ]
});
