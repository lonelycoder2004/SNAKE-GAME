import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base so the build works at https://<user>.github.io/SNAKE-GAME/ and anywhere else.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    target: "es2020",
    chunkSizeWarningLimit: 900
  },
  test: {
    include: ["src/**/*.test.js"]
  }
});
