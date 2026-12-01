import { defineConfig } from "@solidjs/start/config";

export default defineConfig({
  middleware: "src/middleware.ts",
  server: {
    preset: "cloudflare-module",
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      wrangler: {
        // Custom domains are managed in the Cloudflare dashboard.
        name: "nilsbyikinnebandy",
      },
    },
    rollupConfig: {
      external: ["node:async_hooks"],
    },
  },
});
