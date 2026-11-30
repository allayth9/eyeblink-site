// Makes two recordings of the workspace story (client-workspace.spec.mjs with WORK_RECORD=<file>) comparable: what
// differs from one run to the next by design (moments, random ids, keys) becomes a numbered mark, in order of first
// appearance, so an empty diff of two outputs means the same answers.   node e2e/recording.mjs rec.json > rec.txt
import { readFileSync } from "node:fs";
const rec = JSON.parse(readFileSync(process.argv[2], "utf8"));
const marks = new Map(), count = {};
const mark = (kind, v) => { const k = kind + ":" + v; if (!marks.has(k)) marks.set(k, "<" + kind + (count[kind] = (count[kind] || 0) + 1) + ">"); return marks.get(k); };
const scrub = s => s
  .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, "<ts>")
  .replace(/\b(p|t|c|d|f|i|r|cr)_[0-9a-f]{12,16}\b/g, m => mark("id", m))
  .replace(/\bT-[0-9A-F]{5}\b/g, m => mark("ref", m))
  .replace(/\bimp:[0-9a-f]{16}\b/g, m => mark("imp", m))
  .replace(/\bav-[0-9a-f]{16}\b/g, m => mark("avatar", m))
  .replace(/\b[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}\b/g, m => mark("pw", m))
  .replace(/[A-Za-z0-9_-]{80,}/g, m => mark("key", m));
rec.forEach((r, i) => console.log("### " + (i + 1) + " " + r.name + " → " + r.status + " " + r.type + "\n" + scrub(typeof r.body === "string" ? r.body : JSON.stringify(r.body, null, 1)) + "\n"));
