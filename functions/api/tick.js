import { sweepReminders, sweepDeletions } from "../_lib/shared.js";
import { sweepNotify } from "../_lib/work/jobs.js";
import { snapshotIfDue } from "./backup.js";
// GET /api/tick — what runs by itself, on time. The guard (guard/worker.js) calls it every 5 minutes, so these no longer
// wait for someone to open the site: the studio's morning digest, the automatic messages and client reports, sends kept
// for later and retries, recurring tasks, payment and follow-up reminders, accounts whose 14 days are over, and the
// weekly backup. Ordinary visits still start the same jobs, as before.
// Anyone may call it: each job keeps its own pace (5 minutes, hourly, once a day or a week), so calling it more often
// does nothing more, and it answers nothing (204).
export async function onRequestGet({ env }) {
  await Promise.all([sweepNotify(env), sweepReminders(env), sweepDeletions(env), snapshotIfDue(env)]);
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
