import { defineConfig } from "@solidjs/start/config";

export default defineConfig({
  server: {
    preset: "cloudflare-module",
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      wrangler: {
        name: "marklarsfilip-nilsbyikinnebandy",
      },
    },
    rollupConfig: {
      external: ["node:async_hooks"],
    },
  },
});
