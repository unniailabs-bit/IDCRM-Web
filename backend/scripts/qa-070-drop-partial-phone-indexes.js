#!/usr/bin/env node
/**
 * QA-070: remove the three old PARTIAL phone indexes from mobile migration 002
 * (idx_teachers_phone_normalized, idx_parent_accounts_phone_normalized, idx_student_forms_father_phone_normalized).
 * Their WHERE condition is not in any login query, so PostgreSQL never uses them; they only cost time on
 * every insert/update and disk space. The usable replacements come from scripts/qa-071-create-indexes.js.
 *
 * Safe on a live database:
 *  - DRY RUN by default: prints what it finds and changes nothing. Add --apply to remove.
 *  - An old index is only removed when its usable replacement (same phone expression, no WHERE, valid)
 *    already exists on the same table, and when PostgreSQL has never used it (idx_scan = 0 since the
 *    statistics were last reset). Otherwise it is kept and the reason printed (--force skips the usage check).
 *  - DROP INDEX CONCURRENTLY: no lock that blocks logins; lock_timeout 5 s so it gives up instead of queuing.
 *  - Prints the exact statement to re-create each removed index (undo).
 *
 * Connection: the usual DB_HOST / DB_PORT / DB_USER / DB_PASS / DB_NAME (from the environment or .env).
 * Usage:  node scripts/qa-070-drop-partial-phone-indexes.js [--apply] [--force]
 */
require("dotenv").config();
const { Client } = require("pg");

const OLD = [
  { name: "idx_teachers_phone_normalized", table: "teachers", col: "phone" },
  { name: "idx_parent_accounts_phone_normalized", table: "parent_accounts", col: "phone" },
  { name: "idx_student_forms_father_phone_normalized", table: "student_forms", col: "father_phone" },
];

// the phone expression as PostgreSQL prints it, compared ignoring casts, quotes, brackets and spaces
const PHONE = (col) => `"right"(regexp_replace((COALESCE(${col}, ''::character varying))::text, '[^0-9]'::text, ''::text, 'g'::text), 10)`;
const norm = (key) => key.toLowerCase()
  .replace(/::(character varying|text|varchar)/g, "")
  .replace(/["()\s]/g, "");
const keyOf = (def) => {
  const m = def.match(/ USING \w+ (.*?)(?: WHERE .*)?$/);
  return m ? m[1].trim() : def;
};

async function main() {
  const apply = process.argv.includes("--apply");
  const force = process.argv.includes("--force");
  const isSocket = (process.env.DB_HOST || "").startsWith("/");
  const client = new Client({
    host: process.env.DB_HOST || "localhost",
    port: isSocket ? undefined : parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    application_name: "qa-070-drop-partial-phone-indexes",
  });
  await client.connect();
  const db = (await client.query("SELECT current_database() AS d, current_user AS u, inet_server_addr() AS h")).rows[0];
  const reset = (await client.query("SELECT stats_reset FROM pg_stat_database WHERE datname = current_database()")).rows[0]?.stats_reset;
  console.log(`Database: ${db.d} as ${db.u} on ${db.h || "local socket"}${apply ? "" : "  (DRY RUN: nothing is changed; add --apply)"}`);
  console.log(`Usage counters count from: ${reset ? new Date(reset).toISOString() : "the database start (never reset)"}\n`);
  await client.query("SET lock_timeout = '5s'");

  const summary = { removed: 0, wouldRemove: 0, kept: 0, absent: 0, failed: 0 };
  for (const old of OLD) {
    const rows = (await client.query(
      `SELECT c.relname AS name, i.indisvalid AS valid, pg_get_indexdef(i.indexrelid) AS def,
              COALESCE(s.idx_scan, 0)::bigint AS scans, pg_size_pretty(pg_relation_size(i.indexrelid)) AS size
         FROM pg_index i
         JOIN pg_class c ON c.oid = i.indexrelid
         JOIN pg_class t ON t.oid = i.indrelid
         JOIN pg_namespace n ON n.oid = t.relnamespace AND n.nspname = 'public'
         LEFT JOIN pg_stat_user_indexes s ON s.indexrelid = i.indexrelid
        WHERE t.relname = $1`, [old.table])).rows;
    const target = rows.find((r) => r.name === old.name);
    if (!target) { console.log(`GONE     ${old.name} (not in this database)`); summary.absent++; continue; }
    const label = `${old.name}  (${old.table}, ${target.size}, used ${target.scans} times)`;
    if (!/ WHERE /.test(target.def)) {
      console.log(`KEEP     ${label}\n         it is not a partial index here; not the one QA-070 is about`);
      summary.kept++; continue;
    }
    const usable = rows.find((r) => r.name !== old.name && r.valid && !/ WHERE /.test(r.def) && norm(keyOf(r.def)) === norm(PHONE(old.col)));
    if (!usable) {
      console.log(`KEEP     ${label}\n         the usable index on ${old.table}.${old.col} is not there yet: run scripts/qa-071-create-indexes.js first`);
      summary.kept++; continue;
    }
    if (Number(target.scans) > 0 && !force) {
      console.log(`KEEP     ${label}\n         PostgreSQL has used it, so some query needs it: tell Claude (or --force)`);
      summary.kept++; continue;
    }
    const undo = target.def.replace(/^CREATE INDEX /, "CREATE INDEX CONCURRENTLY ");
    if (!apply) {
      console.log(`WOULD    remove ${label}\n         replaced by ${usable.name}\n         undo: ${undo};`);
      summary.wouldRemove++; continue;
    }
    try {
      await client.query(`DROP INDEX CONCURRENTLY IF EXISTS public.${old.name}`);
      console.log(`REMOVED  ${label}\n         replaced by ${usable.name}\n         undo: ${undo};`);
      summary.removed++;
    } catch (e) {
      console.log(`FAILED   ${label}\n         ${e.message}  (nothing changed for this index; run again at a quieter time)`);
      summary.failed++;
    }
  }
  console.log(`\n${apply ? `Removed: ${summary.removed}` : `Would remove: ${summary.wouldRemove}`}, kept: ${summary.kept}, already gone: ${summary.absent}, failed: ${summary.failed}`);
  await client.end();
  if (summary.failed) process.exitCode = 1;
}

module.exports = { OLD };

if (require.main === module) {
  main().catch((e) => { console.error("qa-070-drop-partial-phone-indexes failed:", e.message); process.exitCode = 1; });
}
