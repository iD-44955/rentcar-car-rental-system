import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));

// The production build is written straight into ../frontend so the Flask
// backend (and run.bat / run.sh) can serve it with no Node.js installed.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: resolve(here, "../frontend"),
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://127.0.0.1:5000",
    },
  },
});
