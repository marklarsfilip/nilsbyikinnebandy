import { createMiddleware } from "@solidjs/start/middleware";

const CANONICAL_HOST = "nilsbyikinnebandy.se";

export default createMiddleware({
  onRequest: (event) => {
    const host = event.request.headers.get("host")?.split(":")[0];
    if (host === `www.${CANONICAL_HOST}`) {
      const url = new URL(event.request.url);
      return Response.redirect(`https://${CANONICAL_HOST}${url.pathname}${url.search}`, 301);
    }
  },
});
