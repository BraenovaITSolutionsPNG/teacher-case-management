import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@\/(.*)$/, replacement: path.resolve(__dirname, "client/src/$1") },
      { find: /^@shared\/(.*)$/, replacement: path.resolve(__dirname, "shared/$1") },
      { find: /^@server\/(.*)$/, replacement: path.resolve(__dirname, "server/$1") },
      { find: /^@app\/(.*)$/, replacement: path.resolve(__dirname, "app/$1") },
      { find: /^@assets\/(.*)$/, replacement: path.resolve(__dirname, "assets/$1") },
      { find: /^next\/navigation$/, replacement: path.resolve(__dirname, "client/src/shims/nextNavigation.ts") },
      { find: /^next\/link$/, replacement: path.resolve(__dirname, "client/src/shims/nextLink.tsx") },
      { find: /^next\/image$/, replacement: path.resolve(__dirname, "client/src/shims/nextImage.tsx") },
      { find: /^next\/headers$/, replacement: path.resolve(__dirname, "client/src/shims/nextHeaders.ts") },
    ],
  },
  define: {
    "process.env": {},
  },
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/files": "http://localhost:3000",
    },
  },
  build: {
    outDir: "client/dist",
  },
});
