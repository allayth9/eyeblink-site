// GET /api/health — public: which storage the site can reach (yes/no), and which commit of the code is running
// (Cloudflare Pages names it for every deployment; after a push, this is how to know the new version is the one answering)
export async function onRequestGet({ env }) {
  let db = false;
  if (env.DB) { try { await env.DB.prepare("SELECT 1").first(); db = true; } catch {} }
  return new Response(JSON.stringify({ ok: true, kv: !!env.EB, db, commit: String(env.CF_PAGES_COMMIT_SHA || "").slice(0, 7) || undefined }), { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
