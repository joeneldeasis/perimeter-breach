import { cpSync, createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(rootDir, "assets");

function productionAssets(): Plugin {
  return {
    name: "perimeter-breach-production-assets",
    configureServer(server) {
      server.middlewares.use("/assets", (req, res) => {
        const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/");
        const filePath = path.normalize(path.join(assetsDir, urlPath));
        if (!filePath.startsWith(assetsDir) || !existsSync(filePath) || !statSync(filePath).isFile()) {
          res.statusCode = 404;
          res.end("Not found");
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const types: Record<string, string> = {
          ".glb": "model/gltf-binary",
          ".gltf": "model/gltf+json",
          ".hdr": "image/vnd.radiance",
          ".jpg": "image/jpeg",
          ".jpeg": "image/jpeg",
          ".png": "image/png",
          ".json": "application/json",
          ".md": "text/markdown",
        };
        res.setHeader("Content-Type", types[ext] ?? "application/octet-stream");
        createReadStream(filePath).pipe(res);
      });
    },
    closeBundle() {
      const outDir = path.resolve(rootDir, "dist", "assets");
      mkdirSync(path.dirname(outDir), { recursive: true });
      cpSync(assetsDir, outDir, { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), productionAssets()],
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
