import { defineConfig } from "vite";

export default defineConfig({
  build: {
    lib: {
      entry: "src/index.ts",
      name: "SupportHub",
      fileName: "widget",
      formats: ["iife"], // IIFE so it works as a plain <script> tag
    },
    outDir: "dist",
    rollupOptions: {
      output: {
        // No external deps — bundle everything
        inlineDynamicImports: true,
      },
    },
    // Target modern browsers (reduces bundle size)
    target: "es2020",
    minify: "esbuild",
  },
});
