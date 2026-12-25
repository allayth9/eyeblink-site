// Every action the studio takes in the workspace, by the name the panel sends. The route asks isStudioAction()
// before it lets a request in (and checks the panel's session); studioPost opens the database and hands the request
// to the action's own function, with what every action needs: { ctx, d, env, request, D, at, studio }.
import { json } from "../../shared.js";
import { db } from "../../db.js";
import { now } from "../core.js";
import { actions as tasks } from "./tasks.js";
import { actions as money } from "./money.js";
import { actions as digital } from "./digital.js";
import { actions as messages } from "./messages.js";
import { actions as records } from "./records.js";
const ACTIONS = { ...tasks, ...money, ...digital, ...messages, ...records };
export const isStudioAction = name => typeof name === "string" && Object.hasOwn(ACTIONS, name);
export async function studioPost(ctx, d){
  const { env, request } = ctx;
  const D = await db(env); if (!D) return json({ ok: false, error: "db" }, 503);
  const at = now(), studio = { actor: "studio", actor_name: "Eyeblink Studio" };
  return ACTIONS[d.action]({ ctx, d, env, request, D, at, studio });
}
