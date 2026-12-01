import basicSsl from "@vitejs/plugin-basic-ssl";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => ({
  // A phone reaches the dev server by its LAN address, which only counts as a
  // secure context, and so gets audio worklets, over HTTPS
  plugins: [vue(), mode === "https" && basicSsl()],
  // A minifier works out calc() to a few places, leaving lengths like 1/9 em
  // a hair off a whole pixel; the browser has to do the division
  build: { cssMinify: false },
  // Shared songs from the worker, run beside it with `wrangler dev`
  server: { proxy: { "/api": "http://localhost:8787" } }
}));
