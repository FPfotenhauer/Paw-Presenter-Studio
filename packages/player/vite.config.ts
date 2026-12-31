import { defineConfig } from "vite";

/**
 * Baut den Player als eigenständiges IIFE ohne Modulimporte und ohne Asset-Fetch (ADR-004).
 * Das Ergebnis wird vom Export als Text in die HTML-Datei eingebettet.
 */
export default defineConfig({
  build: {
    target: "es2020",
    lib: { entry: "src/standalone.ts", formats: ["iife"], name: "PawPlayer", fileName: () => "player.iife.js" },
    outDir: "dist",
    emptyOutDir: true,
    minify: true,
    sourcemap: false,
    cssCodeSplit: false,
  },
});
