import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@invoice/shared": resolve(__dirname, "../../packages/shared/src/index.ts"),
    },
  },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom"],
          pdf: ["jspdf"],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
});
