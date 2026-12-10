import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  // App is served from https://mindactuate.github.io/quip-exporter/
  base: "/quip-exporter/",
  plugins: [react()],
  build: {
    // keep "build" so `npm run deploy` (gh-pages -d build) keeps working
    outDir: "build",
  },
  test: {
    environment: "jsdom",
  },
});
