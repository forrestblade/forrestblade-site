/**
 * Cloudflare Worker entry point.
 *
 * This project deploys as a Worker with static assets (the built Astro site in
 * ./dist). The Worker only runs for requests that are not a static file:
 *   - POST/GET /api/audit  -> handled here (the audit form endpoint)
 *   - anything else         -> served from the static assets, including 404
 */
import { handleAudit, type AuditEnv } from "./audit";

export interface Env extends AuditEnv {
  // Static assets binding, configured in wrangler.toml ([assets] binding).
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/audit") {
      return handleAudit(request, env);
    }

    // Fall back to the static site (and its 404 handling).
    return env.ASSETS.fetch(request);
  },
};
