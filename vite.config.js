import { defineConfig } from "vite";

// GitHub Pages serves a project site under /<repo-name>/, so the built assets
// need that base. Local dev stays at "/".
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/password-crack-demo/" : "/",
  server: {
    port: 5180,
    strictPort: true
  }
}));
