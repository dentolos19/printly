import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const serverUrl = process.env.SERVER_URL ?? "http://localhost:3001";

export default defineConfig({
  server: {
    port: 3000,
    strictPort: true,
    // Mirrors the edge's routes so local development uses the same paths as deployed stages.
    proxy: {
      "/api": { target: serverUrl, ws: true },
      "^/assets/[^/]+/view$": {
        target: serverUrl,
        rewrite: (path) => path.replace(/^\/assets\/([^/]+)\/view$/, "/api/asset/$1/file"),
      },
    },
  },
  plugins: [tanstackStart(), viteReact(), tailwindcss()],
});
