#!/usr/bin/env node
/**
 * QA-054 / NEW-08: remove the duplicate UNIQUE constraints that the old startup `sequelize.sync({ alter: true })`
 * added on every boot (form_links.token -> form_links_token_key1, _key2, ...; super_admins.email -> super_admins_email_key1, ...).
 * Run it only after QA-005 is deployed (otherwise the next startup adds another copy).
 *
 *  - Finds groups of identical UNIQUE indexes on the same table (same columns, same options, same WHERE),
 *    in any table of the public schema, and keeps exactly one per group:
 *    the one a foreign key uses, else one backed by a constraint, else the shortest (original) name.
 *  - Groups that include a primary key are only reported, never changed.
 *  - Only drops; no data changes. One identical rule always remains, so uniqueness is enforced throughout.
 *  - One transaction: either every extra copy is dropped or nothing is. It waits at most 5 s for each
 *    table lock (lock_timeout), so it fails instead of making the apps queue behind it; just run it again later.
 *  - Default is a dry run (prints the plan, changes nothing). Add --apply to make the change.
 *
 * Connection: the usual DB_HOST / DB_PORT / DB_USER / DB_PASS / DB_NAME (from the environment or .env).
 * Usage:  node scripts/qa-054-drop-duplicate-unique-constraints.js            (dry run)
 *         node scripts/qa-054-drop-duplicate-unique-constraints.js --apply    (drop the extra copies)
 */
require("dotenv").config();
const { Client } = require("pg");

// Every unique index in public, with what identifies a duplicate: the table and the index definition without its name.
const LIST = `
SELECT t.relname AS table_name, ic.relname AS index_name, i.indisprimary AS is_primary,
       con.conname AS constraint_name,
       EXISTS (SELECT 1 FROM pg_constraint fk WHERE fk.contype = 'f' AND fk.conindid = i.indexrelid) AS used_by_fk,
       regexp_replace(pg_get_indexdef(i.indexrelid), '^CREATE UNIQUE INDEX \\S+ ON ', '') AS definition
FROM pg_index i
JOIN pg_class ic ON ic.oid = i.indexrelid
JOIN pg_class t ON t.oid = i.indrelid
JOIN pg_namespace n ON n.oid = t.relnamespace
LEFT JOIN pg_constraint con ON con.conindid = i.indexrelid AND con.conrelid = t.oid AND con.contype IN ('u', 'p')
WHERE n.nspname = 'public' AND i.indisunique
ORDER BY t.relname, ic.relname`;

function plan(rows) {
  const groups = new Map();
  for (const r of rows) {
    const key = `${r.table_name}\u0000${r.definition}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const result = [];
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const rank = (r) => [r.used_by_fk ? 0 : 1, r.constraint_name ? 0 : 1, r.index_name.length, r.index_name];
    list.sort((a, b) => {
      const x = rank(a), y = rank(b);
      for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
      return 0;
    });
    const hasPk = list.some((r) => r.is_primary);
    result.push({ table: list[0].table_name, definition: list[0].definition, keep: list[0], extra: list.slice(1), hasPk });
  }
  return result;
}

const q = (id) => '"' + id.replace(/"/g, '""') + '"';

async function main() {
  const apply = process.argv.includes("--apply");
  const isSocket = (process.env.DB_HOST || "").startsWith("/");
  const client = new Client({
    host: process.env.DB_HOST || "localhost",
    port: isSocket ? undefined : parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    application_name: "qa-054-drop-duplicate-unique-constraints",
  });
  await client.connect();
  const db = (await client.query("SELECT current_database() AS d, current_user AS u, inet_server_addr() AS h")).rows[0];
  console.log(`Database: ${db.d} as ${db.u} on ${db.h || "local socket"}${apply ? "" : "  (DRY RUN: nothing is changed; add --apply to drop)"}\n`);

  const groups = plan((await client.query(LIST)).rows);
  const todo = groups.filter((g) => !g.hasPk);
  for (const g of groups) {
    console.log(`${g.table}: ${g.extra.length + 1} identical unique rules ${g.definition}`);
    if (g.hasPk) { console.log(`  SKIP: includes the primary key; not changed\n`); continue; }
    console.log(`  keep ${g.keep.constraint_name || g.keep.index_name}${g.keep.used_by_fk ? " (used by a foreign key)" : ""}`);
    console.log(`  ${apply ? "drop" : "would drop"} ${g.extra.length}: ${g.extra.map((r) => r.constraint_name || r.index_name).join(", ")}\n`);
  }
  const total = todo.reduce((n, g) => n + g.extra.length, 0);
  if (!total) {
    console.log("Nothing to drop: no duplicate unique rules.");
    await client.end();
    return;
  }
  if (!apply) {
    console.log(`Would drop ${total} duplicate unique rule(s) in ${todo.length} group(s). Run again with --apply to drop them.`);
    await client.end();
    return;
  }

  const t0 = Date.now();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '60s'");
    for (const g of todo) {
      for (const r of g.extra) {
        if (r.constraint_name) await client.query(`ALTER TABLE public.${q(g.table)} DROP CONSTRAINT ${q(r.constraint_name)}`);
        else await client.query(`DROP INDEX public.${q(r.index_name)}`);
      }
    }
    // the kept rule must still be there and still unique before we commit
    const after = plan((await client.query(LIST)).rows).filter((g) => !g.hasPk);
    if (after.length) throw new Error(`duplicates still present after dropping (${after.map((g) => g.table).join(", ")})`);
    for (const g of todo) {
      const kept = (await client.query(
        `SELECT 1 FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid WHERE c.relname = $1 AND i.indisunique AND i.indisvalid`,
        [g.keep.index_name])).rowCount;
      if (!kept) throw new Error(`kept rule ${g.keep.index_name} is missing or not valid`);
    }
    await client.query("COMMIT");
    console.log(`Dropped ${total} duplicate unique rule(s) in ${todo.length} group(s) in ${((Date.now() - t0) / 1000).toFixed(1)} s. One rule per group kept.`);
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    const lock = /lock timeout/i.test(e.message);
    console.log(`FAILED: ${e.message}\nNothing was changed (the whole change was rolled back).${lock ? " A table was busy: run it again in a quieter moment." : ""}`);
    process.exitCode = 1;
  }
  await client.end();
}

module.exports = { plan, LIST };

if (require.main === module) {
  main().catch((e) => { console.error("qa-054-drop-duplicate-unique-constraints failed:", e.message); process.exitCode = 1; });
}
