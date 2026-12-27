import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(rootDir, "./src") },
      // Exact match only: addons import "three", while subpaths like three/webgpu stay intact.
      {
        find: /^three$/,
        replacement: path.resolve(rootDir, "node_modules/three/build/three.webgpu.js"),
      },
    ],
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  build: {
    target: "es2022",
    sourcemap: true,
  },
});
