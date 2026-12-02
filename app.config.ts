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
        // These are public Supabase client settings; Wrangler keeps them in
        // sync on deploy. They are also used as client defaults at build time.
        vars: {
          VITE_SUPABASE_URL: "https://etnyjigkzaioyuctvwsu.supabase.co",
          VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_llR368JGNKrNKw38Q0xr8A_AEARVErs",
        },
      },
    },
    rollupConfig: {
      external: ["node:async_hooks"],
    },
  },
});
