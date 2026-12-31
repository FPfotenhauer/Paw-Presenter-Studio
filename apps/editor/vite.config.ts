import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

// Relativer Base-Pfad: Deployment in Unterverzeichnissen (z. B. GitHub Pages) ist möglich.
export default defineConfig({
  base: "./",
  plugins: [vue()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: { target: "es2022", outDir: "dist" },
});
