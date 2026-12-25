// The site's database (Cloudflare D1, binding "DB"): every table, in one place. Two families:
//   the workspace (projects, tasks, invoices…): SCHEMA makes its tables and MIGRATIONS holds every change made to them
//     since, in order; db(env) puts both in place before the first query of each worker instance.
//   the site's own small tables (attempt counters, the security log, visit and view counts…): TABLES, made one by one by
//     table(env, name) the first time each is needed, apart from the workspace, so that sign-in, the logs and the
//     counts never wait on a workspace change (or fail with one).
// A new workspace table: a CREATE TABLE IF NOT EXISTS line in SCHEMA. A new column: an ALTER TABLE line at the END of
// MIGRATIONS (SCHEMA keeps each table as it was first made). MIGRATIONS only grows at its end: never edit, reorder or
// remove a line (meta "schema" counts how many this database has had), and write each one so that running it twice
// does no harm.
const SCHEMA = [
  // money a client paid ahead (an advance, «سلفة»): positive rows; using it on an invoice adds a negative row tied to that invoice
  `CREATE TABLE IF NOT EXISTS credits (id TEXT PRIMARY KEY, email TEXT NOT NULL, amount REAL NOT NULL, currency TEXT NOT NULL DEFAULT '$', method TEXT, note TEXT, date TEXT, invoice_id TEXT, created_at TEXT NOT NULL)`,
  // which months of a client's package an invoice already covers
  `CREATE TABLE IF NOT EXISTS pkg_billed (email TEXT NOT NULL, month TEXT NOT NULL, invoice_id TEXT NOT NULL, PRIMARY KEY (email, month))`,
  `CREATE TABLE IF NOT EXISTS pkg_pay (invoice_id TEXT NOT NULL, email TEXT NOT NULL, month TEXT NOT NULL, amount REAL NOT NULL, kind TEXT NOT NULL DEFAULT 'pkg', created_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)`,
  `CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, client_email TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', type TEXT NOT NULL DEFAULT 'custom',
     status TEXT NOT NULL DEFAULT 'active', services TEXT NOT NULL DEFAULT '[]', start_date TEXT, end_date TEXT, quota INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS projects_client ON projects(client_email)`,
  `CREATE TABLE IF NOT EXISTS project_members (project_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', added_at TEXT, PRIMARY KEY (project_id, email))`,
  `CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, ref TEXT NOT NULL UNIQUE, project_id TEXT NOT NULL, client_email TEXT NOT NULL, title TEXT NOT NULL, type TEXT NOT NULL DEFAULT '',
     description TEXT NOT NULL DEFAULT '', details TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', priority TEXT NOT NULL DEFAULT 'normal', requested_date TEXT, confirmed_date TEXT,
     status TEXT NOT NULL DEFAULT 'new', links TEXT NOT NULL DEFAULT '[]', studio_note TEXT NOT NULL DEFAULT '', change_request TEXT, recurring TEXT, created_by TEXT,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL, completed_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS tasks_project ON tasks(project_id, updated_at)`,
  `CREATE INDEX IF NOT EXISTS tasks_client ON tasks(client_email, updated_at)`,
  `CREATE INDEX IF NOT EXISTS tasks_status ON tasks(status)`,
  `CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL, actor_name TEXT NOT NULL DEFAULT '', client_email TEXT,
     project_id TEXT, task_id TEXT, kind TEXT NOT NULL, data TEXT NOT NULL DEFAULT '{}')`,
  `CREATE INDEX IF NOT EXISTS activity_client ON activity(client_email, id)`,
  `CREATE INDEX IF NOT EXISTS activity_project ON activity(project_id, id)`,
  `CREATE INDEX IF NOT EXISTS activity_task ON activity(task_id, id)`,
  `CREATE TABLE IF NOT EXISTS deliverables (id TEXT PRIMARY KEY, task_id TEXT NOT NULL, project_id TEXT NOT NULL, client_email TEXT NOT NULL, version INTEGER NOT NULL, label TEXT NOT NULL,
     is_final INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL DEFAULT '', url TEXT NOT NULL, links TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'sent',
     decision_note TEXT NOT NULL DEFAULT '', points TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL, decided_at TEXT, decided_by TEXT)`,
  `CREATE INDEX IF NOT EXISTS deliverables_task ON deliverables(task_id, version)`,
  `CREATE INDEX IF NOT EXISTS deliverables_project ON deliverables(project_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, scope TEXT NOT NULL, project_id TEXT NOT NULL, task_id TEXT, client_email TEXT NOT NULL, author TEXT NOT NULL, author_name TEXT NOT NULL DEFAULT '',
     body TEXT NOT NULL, links TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL, deleted_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS comments_task ON comments(task_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS comments_project ON comments(project_id, scope, created_at)`,
  `CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, client_email TEXT NOT NULL, task_id TEXT, category TEXT NOT NULL DEFAULT 'other', title TEXT NOT NULL, url TEXT NOT NULL,
     note TEXT NOT NULL DEFAULT '', added_by TEXT NOT NULL, added_name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, deleted_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS files_project ON files(project_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, recipient TEXT NOT NULL, kind TEXT NOT NULL, cat TEXT NOT NULL, link TEXT NOT NULL DEFAULT '',
     data TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL, read_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS notifications_rcpt ON notifications(recipient, id)`,
  `CREATE TABLE IF NOT EXISTS notify_prefs (email TEXT PRIMARY KEY, email_cats TEXT NOT NULL DEFAULT '{}', wa_cats TEXT NOT NULL DEFAULT '{}', wa_phone TEXT,
     wa_consent_at TEXT, wa_consent_v TEXT, wa_withdrawn_at TEXT, updated_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS notify_prefs_phone ON notify_prefs(wa_phone)`,
  `CREATE TABLE IF NOT EXISTS notify_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, channel TEXT NOT NULL, recipient TEXT NOT NULL, target TEXT, kind TEXT NOT NULL,
     status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 1, error TEXT, next_try_at TEXT, provider_id TEXT, delivery TEXT, payload TEXT)`,
  `CREATE INDEX IF NOT EXISTS notify_log_retry ON notify_log(status, next_try_at)`,
  `CREATE INDEX IF NOT EXISTS notify_log_provider ON notify_log(provider_id)`,
  `CREATE TABLE IF NOT EXISTS scheduled_sends (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, recipient TEXT NOT NULL, kind TEXT NOT NULL, t TEXT NOT NULL, extra TEXT NOT NULL, created_at TEXT NOT NULL, sent_at TEXT, cancelled_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS rule_log (rule TEXT NOT NULL, key TEXT NOT NULL, recipient TEXT NOT NULL DEFAULT '', at TEXT NOT NULL, outcome TEXT NOT NULL DEFAULT 'sent', PRIMARY KEY (rule, key))`,
  `CREATE TABLE IF NOT EXISTS pending_sends (id INTEGER PRIMARY KEY AUTOINCREMENT, rule TEXT NOT NULL, key TEXT NOT NULL, recipient TEXT NOT NULL, kind TEXT NOT NULL, t TEXT NOT NULL, extra TEXT NOT NULL, title TEXT NOT NULL, sub TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, done_at TEXT, outcome TEXT)`,
  `CREATE TABLE IF NOT EXISTS report_cfg (email TEXT PRIMARY KEY, every INTEGER NOT NULL DEFAULT 0, dow INTEGER NOT NULL DEFAULT 1, mode TEXT NOT NULL DEFAULT 'ask', projects TEXT NOT NULL DEFAULT '"all"', inc TEXT NOT NULL DEFAULT '{}', last_to TEXT, started TEXT, updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS client_reports (id TEXT PRIMARY KEY, email TEXT NOT NULL, from_d TEXT NOT NULL, to_d TEXT NOT NULL, data TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', sent_at TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS invoices (id TEXT PRIMARY KEY, no TEXT NOT NULL UNIQUE, client_email TEXT NOT NULL, project_id TEXT, title TEXT NOT NULL DEFAULT '', period TEXT NOT NULL DEFAULT '',
     items TEXT NOT NULL DEFAULT '[]', currency TEXT NOT NULL DEFAULT '$', discount REAL NOT NULL DEFAULT 0, total REAL NOT NULL DEFAULT 0, paid REAL NOT NULL DEFAULT 0, refunded REAL NOT NULL DEFAULT 0,
     status TEXT NOT NULL DEFAULT 'pending', issue_date TEXT NOT NULL, due_date TEXT, note TEXT NOT NULL DEFAULT '', payments TEXT NOT NULL DEFAULT '[]', sent_at TEXT, reminded_at TEXT,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS invoices_client ON invoices(client_email, issue_date)`,
  `CREATE INDEX IF NOT EXISTS invoices_status ON invoices(status, due_date)`,
  // Eyeblink Digital (26 Dec): a client's site, store, platform or app with its agreed value, and the installments it is paid in
  `CREATE TABLE IF NOT EXISTS dprojects (id TEXT PRIMARY KEY, client_email TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, value REAL NOT NULL, currency TEXT NOT NULL DEFAULT '$', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS dschedule (id TEXT PRIMARY KEY, dproject_id TEXT NOT NULL, client_email TEXT NOT NULL, pos INTEGER NOT NULL, label TEXT NOT NULL, amount REAL NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS recurring (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, client_email TEXT NOT NULL, title TEXT NOT NULL, type TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
     every TEXT NOT NULL DEFAULT 'month', dow INTEGER, dom INTEGER, due_days INTEGER NOT NULL DEFAULT 5, next_run TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, runs INTEGER NOT NULL DEFAULT 0, last_ref TEXT,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS recurring_next ON recurring(active, next_run)`,
  // phase 9: the studio's record of each client — a stable id, contact details, internal notes and status (active / paused / archived).
  // Every other table already points at the client by its unique account e-mail (client_email); this row gives that client an id of its own.
  `CREATE TABLE IF NOT EXISTS clients (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL DEFAULT '', company TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
     logo_url TEXT, status TEXT NOT NULL DEFAULT 'active', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, archived_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS clients_status ON clients(status)`,
  `CREATE INDEX IF NOT EXISTS files_client ON files(client_email, created_at)`,
  `CREATE INDEX IF NOT EXISTS deliverables_client ON deliverables(client_email, created_at)`,
  // phase 10: notifications outside the site — this device (Web Push) and Telegram
  `CREATE TABLE IF NOT EXISTS push_subs (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, ua TEXT, created_at TEXT NOT NULL, last_ok_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS push_subs_email ON push_subs(email)`,
  `CREATE TABLE IF NOT EXISTS tg_links (email TEXT PRIMARY KEY, chat_id TEXT NOT NULL UNIQUE, username TEXT, linked_at TEXT NOT NULL)`,
  // the two quiet first-visit hints (welcome strip, player tip): shown once per client
  `CREATE TABLE IF NOT EXISTS client_tips (email TEXT NOT NULL, k TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (email, k))`,
  // the client's brand library: colours, fonts, style and music here; logos and font files in brand_assets (files in R2 under b/…)
  `CREATE TABLE IF NOT EXISTS brand_kits (email TEXT PRIMARY KEY, colors TEXT NOT NULL DEFAULT '[]', fonts TEXT NOT NULL DEFAULT '[]', style TEXT NOT NULL DEFAULT '', music TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS brand_assets (id TEXT PRIMARY KEY, email TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, key TEXT NOT NULL, size INTEGER, type TEXT, created_at TEXT NOT NULL, deleted_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS brand_assets_email ON brand_assets(email, created_at)`,
];
// columns added to tables that already exist on the live database (run once, in order; meta "schema" keeps the count)
const MIGRATIONS = [
  "ALTER TABLE tasks ADD COLUMN brief TEXT",
  "ALTER TABLE tasks ADD COLUMN over_quota INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE projects ADD COLUMN drive_url TEXT",
  "ALTER TABLE projects ADD COLUMN auto_report INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE tasks ADD COLUMN assignee TEXT",
  "ALTER TABLE notify_prefs ADD COLUMN push_cats TEXT NOT NULL DEFAULT '{}'",
  "ALTER TABLE notify_prefs ADD COLUMN tg_cats TEXT NOT NULL DEFAULT '{}'",
  "ALTER TABLE projects ADD COLUMN cadence TEXT",
  "ALTER TABLE invoices ADD COLUMN scope TEXT",
  // logos are now «on a background» or «transparent»: the dark ones had a background; a light one moves to transparent when its format can be (the key keeps its old folder)
  "UPDATE brand_assets SET kind='logo_bg' WHERE kind='logo_dark'",
  "UPDATE brand_assets SET kind=CASE WHEN type IN ('image/png','image/svg+xml','image/webp','image/gif') THEN 'logo_clear' ELSE 'logo_bg' END WHERE kind='logo_light'",
  "ALTER TABLE projects ADD COLUMN terms TEXT",
  "ALTER TABLE tasks ADD COLUMN unit TEXT",
  "ALTER TABLE tasks ADD COLUMN extras TEXT",
  "ALTER TABLE projects ADD COLUMN carry TEXT",
  // 19 Nov: the package belongs to the client (all their projects draw from it); a project can stand outside it
  "ALTER TABLE clients ADD COLUMN terms TEXT",
  "ALTER TABLE clients ADD COLUMN carry TEXT",
  "ALTER TABLE projects ADD COLUMN in_pkg INTEGER NOT NULL DEFAULT 1",
  "UPDATE clients SET terms=(SELECT p.terms FROM projects p WHERE p.client_email=clients.email AND p.terms IS NOT NULL ORDER BY p.updated_at DESC LIMIT 1), carry=(SELECT p.carry FROM projects p WHERE p.client_email=clients.email AND p.terms IS NOT NULL ORDER BY p.updated_at DESC LIMIT 1) WHERE terms IS NULL",
  "ALTER TABLE projects ADD COLUMN single INTEGER NOT NULL DEFAULT 0",
  // 19 Nov: billing from the work itself: a task remembers the invoice it went on; an invoice keeps what it covers
  "ALTER TABLE tasks ADD COLUMN invoice_id TEXT",
  "ALTER TABLE invoices ADD COLUMN annex TEXT",
  "ALTER TABLE invoices ADD COLUMN links TEXT",
  // 19 Nov, once: Otad's «أزميل» episodes were filed under one-off works; they are a finished program of their own
  "INSERT INTO projects (id, client_email, name, type, status, created_at, updated_at) SELECT 'p_azm' || lower(hex(randomblob(5))), c.email, 'أزميل', 'program', 'completed', strftime('%Y-%m-%dT%H:%M:%fZ','now'), strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM clients c WHERE (c.name LIKE '%أوتاد%' OR c.name LIKE '%اوتاد%') AND NOT EXISTS (SELECT 1 FROM projects x WHERE x.client_email=c.email AND x.name='أزميل') AND EXISTS (SELECT 1 FROM tasks k JOIN projects p ON p.id=k.project_id WHERE p.client_email=c.email AND p.single=1 AND (k.title LIKE 'أزميل%' OR k.title LIKE 'ازميل%'))",
  "UPDATE tasks SET project_id=(SELECT x.id FROM projects x WHERE x.client_email=tasks.client_email AND x.name='أزميل' LIMIT 1), updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE (title LIKE 'أزميل%' OR title LIKE 'ازميل%') AND project_id IN (SELECT id FROM projects WHERE single=1) AND EXISTS (SELECT 1 FROM projects x WHERE x.client_email=tasks.client_email AND x.name='أزميل')",
  "UPDATE deliverables SET project_id=(SELECT k.project_id FROM tasks k WHERE k.id=deliverables.task_id) WHERE task_id IN (SELECT k.id FROM tasks k JOIN projects x ON x.id=k.project_id WHERE x.name='أزميل') AND project_id<>(SELECT k.project_id FROM tasks k WHERE k.id=deliverables.task_id)",
  // once: «أزميل» joins Otad's periodic report when the report lists chosen projects
  "UPDATE report_cfg SET projects=json_insert(projects,'$[#]',(SELECT x.id FROM projects x WHERE x.client_email=report_cfg.email AND x.name='أزميل' LIMIT 1)) WHERE json_valid(projects) AND json_type(projects)='array' AND EXISTS (SELECT 1 FROM projects x WHERE x.client_email=report_cfg.email AND x.name='أزميل') AND NOT EXISTS (SELECT 1 FROM json_each(report_cfg.projects) j JOIN projects x ON x.id=j.value WHERE x.client_email=report_cfg.email AND x.name='أزميل')",
  // 20 Nov, once: the work an older invoice lists by name is linked to that invoice (only names used once by the client)
  "UPDATE tasks SET invoice_id=(SELECT i.id FROM invoices i, json_each(i.annex) g, json_each(g.value, '$.items') it WHERE i.client_email=tasks.client_email AND i.status!='cancelled' AND (CASE it.type WHEN 'text' THEN it.value ELSE json_extract(it.value,'$.t') END)=tasks.title ORDER BY i.created_at LIMIT 1) WHERE invoice_id IS NULL AND status NOT IN ('cancelled','rejected') AND (SELECT COUNT(*) FROM tasks t2 WHERE t2.client_email=tasks.client_email AND t2.title=tasks.title AND t2.status NOT IN ('cancelled','rejected'))=1 AND EXISTS (SELECT 1 FROM invoices i, json_each(i.annex) g, json_each(g.value, '$.items') it WHERE i.client_email=tasks.client_email AND i.status!='cancelled' AND i.annex IS NOT NULL AND (CASE it.type WHEN 'text' THEN it.value ELSE json_extract(it.value,'$.t') END)=tasks.title)",
  // 25 Nov: an invoice imported from an earlier PDF keeps that file ({pdf})
  "ALTER TABLE invoices ADD COLUMN source TEXT",
  // the exact moment a client asks for (28 Nov): appended last, the count in meta "schema" runs only what is new
  "ALTER TABLE tasks ADD COLUMN requested_at TEXT",
  "ALTER TABLE tasks ADD COLUMN requested_tz TEXT",
  // a project file's size in bytes (1 Dec): the file center shows it on the file's row
  "ALTER TABLE files ADD COLUMN size INTEGER",
  // 26 Dec: what an invoice is for: an installment of a digital project (dstage_id), extra work on one (dproject_id alone), or content (neither);
  // an installment never has two live invoices
  "ALTER TABLE invoices ADD COLUMN dproject_id TEXT",
  "ALTER TABLE invoices ADD COLUMN dstage_id TEXT",
  "CREATE UNIQUE INDEX IF NOT EXISTS invoices_dstage ON invoices(dstage_id) WHERE dstage_id IS NOT NULL AND status<>'cancelled'",
];
let READY = false;
export async function db(env){
  const D = env.DB; if (!D) return null;
  if (!READY) {
    await D.batch(SCHEMA.map(s => D.prepare(s)));
    const done = +(((await D.prepare("SELECT v FROM meta WHERE k='schema'").first()) || {}).v || 0);
    const mark = n => D.prepare("INSERT INTO meta (k, v) VALUES ('schema', ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(n));
    for (let i = done; i < MIGRATIONS.length; i++) {
      // a change and its number are written together (one transaction): a change that held is never applied again,
      // and one that fails leaves the count at the last that held, so the next request starts from there
      try { await D.batch([D.prepare(MIGRATIONS[i]), mark(i + 1)]); }
      catch (e) { if (!/duplicate column/i.test(String(e && e.message || e))) throw e; await mark(i + 1).run(); }   // the column is already there
    }
    READY = true;
  }
  return D;
}
// ---- the site's own small tables ----
const TABLES = {
  // attempt counters: sign-in tries, codes, requests an hour… (shared.js: hits, bump, limited)
  limits: "CREATE TABLE IF NOT EXISTS limits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, exp INTEGER NOT NULL)",
  // the panel's security log, kept 90 days (shared.js: secLog; api/auth.js reads it)
  security_log: "CREATE TABLE IF NOT EXISTS security_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, kind TEXT NOT NULL, ip TEXT, city TEXT, country TEXT, agent TEXT, data TEXT)",
  // running numbers: 'inv' is the invoice counter (shared.js: newInvoice)
  seq: "CREATE TABLE IF NOT EXISTS seq (name TEXT PRIMARY KEY, n INTEGER NOT NULL)",
  // the day's visit totals, one row a day (api/track.js)
  stats: "CREATE TABLE IF NOT EXISTS stats (day TEXT PRIMARY KEY, data TEXT NOT NULL)",
  // what the browser's content policy blocked, counted per day and line, kept 30 days (api/csp.js)
  csp: "CREATE TABLE IF NOT EXISTS csp (day TEXT NOT NULL, line TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, line))",
  // how often each shared work link was opened (w/[[path]].js)
  share_opens: "CREATE TABLE IF NOT EXISTS share_opens (slug TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, last TEXT)",
  // views and likes of the works in the gallery (api/views.js)
  work_views: "CREATE TABLE IF NOT EXISTS work_views (id TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, seed INTEGER NOT NULL DEFAULT 0, updated_at TEXT)",
  view_hits: "CREATE TABLE IF NOT EXISTS view_hits (k TEXT PRIMARY KEY, day TEXT NOT NULL)",
  work_likes: "CREATE TABLE IF NOT EXISTS work_likes (id TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)",
  like_seed: "CREATE TABLE IF NOT EXISTS like_seed (id TEXT PRIMARY KEY, seed INTEGER NOT NULL DEFAULT 0)",
  like_hits: "CREATE TABLE IF NOT EXISTS like_hits (k TEXT PRIMARY KEY, id TEXT NOT NULL, at TEXT, who TEXT)",
  interest: "CREATE TABLE IF NOT EXISTS interest (k TEXT PRIMARY KEY, day TEXT NOT NULL, works TEXT, told INTEGER NOT NULL DEFAULT 0)",
  // requests that broke on the server, one row per error per hour, kept 30 days (_lib/errors.js; the guard reads the week's total)
  errors: "CREATE TABLE IF NOT EXISTS errors (key TEXT NOT NULL, hour TEXT NOT NULL, route TEXT NOT NULL, method TEXT NOT NULL, message TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (key, hour))",
};
const MADE = new Set();   // per worker instance, like READY
// the database with these tables in place (null where there is no D1): const D = await table(env, "limits")
export async function table(env, ...names){
  const D = env.DB; if (!D) return null;
  const todo = names.filter(n => !MADE.has(n));
  if (todo.length) { await D.batch(todo.map(n => D.prepare(TABLES[n]))); todo.forEach(n => MADE.add(n)); }
  return D;
}
