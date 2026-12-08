#!/usr/bin/env node
/**
 * QA-071: create the indexes the hot queries need (student lists, attendance summary, parent feeds,
 * QR verify, parent login, chat). Safe to run on a live database:
 *
 *  - CREATE INDEX CONCURRENTLY: no table lock, the apps keep reading and writing while it builds.
 *  - Idempotent: an index is skipped when an index with the same definition already exists under ANY name.
 *  - Repairs a half-built (INVALID) index left by an interrupted earlier run, then builds it again.
 *  - Skips an index whose table or columns do not exist in this database.
 *  - --dry-run: only prints what it would do.
 *
 * Connection: the usual DB_HOST / DB_PORT / DB_USER / DB_PASS / DB_NAME (from the environment or .env).
 * Usage:  node scripts/qa-071-create-indexes.js [--dry-run]
 * The same statements are in migrations/qa-071-indexes.sql for reference.
 */
require("dotenv").config();
const { Client } = require("pg");

const PHONE = (col) => `"right"(regexp_replace((COALESCE(${col}, ''::character varying))::text, '[^0-9]'::text, ''::text, 'g'::text), 10)`;

// key: the index key exactly as PostgreSQL prints it in pg_get_indexdef (used to find an equivalent index)
// create: the column list used in CREATE INDEX
const INDEXES = [
  { name: "idx_student_forms_school_class_div_roll", table: "student_forms", cols: ["school_id", "class_id", "division_id", "roll_number"],
    create: "(school_id, class_id, division_id, roll_number)", key: "(school_id, class_id, division_id, roll_number)",
    why: "school student lists, dashboard counts, teacher attendance summary" },
  { name: "idx_student_forms_division_status", table: "student_forms", cols: ["division_id", "status"],
    create: "(division_id, status)", key: "(division_id, status)",
    why: "teacher class lists ('my division' students)" },
  { name: "idx_student_forms_teacher_status", table: "student_forms", cols: ["teacher_id", "status"],
    create: "(teacher_id, status)", key: "(teacher_id, status)",
    why: "web teacher dashboard / student lists (forms filled in by a teacher)" },
  { name: "idx_student_forms_form_token", table: "student_forms", cols: ["form_token"],
    create: "(form_token)", key: "(form_token)",
    why: "public QR / ID card verify" },
  { name: "idx_student_forms_father_phone_any", table: "student_forms", cols: ["father_phone"],
    create: `((right(regexp_replace(coalesce(father_phone, ''), '[^0-9]', '', 'g'), 10)))`, key: `(${PHONE("father_phone")})`,
    why: "parent login lookup (the existing partial index is not usable by the query, QA-070)" },
  { name: "idx_student_forms_mother_phone_any", table: "student_forms", cols: ["mother_phone"],
    create: `((right(regexp_replace(coalesce(mother_phone, ''), '[^0-9]', '', 'g'), 10)))`, key: `(${PHONE("mother_phone")})`,
    why: "parent login lookup (mother's number)" },
  { name: "idx_student_forms_father_email_lower", table: "student_forms", cols: ["father_email"],
    create: "((lower(father_email)))", key: "(lower((father_email)::text))",
    why: "parent login: linking a parent's students by phone OR email (one unindexed OR branch scans all students)" },
  { name: "idx_teachers_phone_any", table: "teachers", cols: ["phone"],
    create: `((right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10)))`, key: `(${PHONE("phone")})`,
    why: "teacher / unified login lookup (the existing partial index is not usable by the query, QA-070)" },
  { name: "idx_parent_accounts_phone_any", table: "parent_accounts", cols: ["phone"],
    create: `((right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10)))`, key: `(${PHONE("phone")})`,
    why: "parent login lookup (the existing partial index is not usable by the query, QA-070)" },
  { name: "idx_divisions_teacher_id", table: "divisions", cols: ["teacher_id"],
    create: "(teacher_id)", key: "(teacher_id)", why: "'my divisions' sub-queries (teacher screens)" },
  { name: "idx_divisions_class_id", table: "divisions", cols: ["class_id"],
    create: "(class_id)", key: "(class_id)", why: "divisions of a class" },
  { name: "idx_classes_school_id", table: "classes", cols: ["school_id"],
    create: "(school_id)", key: "(school_id)", why: "classes of a school" },
  { name: "idx_teachers_school_id", table: "teachers", cols: ["school_id"],
    create: "(school_id)", key: "(school_id)", why: "teachers of a school" },
  { name: "idx_notifications_school_class_created", table: "notifications", cols: ["school_id", "class_id", "created_at"],
    create: "(school_id, class_id, created_at DESC)", key: "(school_id, class_id, created_at DESC)",
    why: "parent announcement feed" },
  { name: "idx_materials_class_school_created", table: "materials", cols: ["class_id", "school_id", "created_at"],
    create: "(class_id, school_id, created_at DESC)", key: "(class_id, school_id, created_at DESC)",
    why: "parent materials feed" },
  { name: "idx_mcq_questions_school_class", table: "mcq_questions", cols: ["school_id", "class_id"],
    create: "(school_id, class_id)", key: "(school_id, class_id)", why: "parent MCQ feed (school) and MCQ practice (school + class)" },
  { name: "idx_tsm_student_teacher_created", table: "teacher_student_messages", cols: ["student_id", "teacher_id", "created_at"],
    create: "(student_id, teacher_id, created_at)", key: "(student_id, teacher_id, created_at)",
    why: "teacher-parent chat" },
];

const keyOf = (indexdef) => {
  const m = indexdef.match(/ USING \w+ (.*)$/);
  return m ? m[1].trim() : indexdef;
};
// Compare index keys ignoring how PostgreSQL prints casts, quotes, brackets and spaces
// (e.g. a text column prints without "::character varying"). Partial indexes (WHERE ...) never match.
const norm = (key) => key.toLowerCase()
  .replace(/::(character varying|text|varchar|integer|bigint|smallint|date|timestamp with(out)? time zone)/g, "")
  .replace(/["()\s]/g, "");

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const isSocket = (process.env.DB_HOST || "").startsWith("/");
  const client = new Client({
    host: process.env.DB_HOST || "localhost",
    port: isSocket ? undefined : parseInt(process.env.DB_PORT, 10) || 5432,
    user: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    application_name: "qa-071-create-indexes",
  });
  await client.connect();
  const db = (await client.query("SELECT current_database() AS d, current_user AS u, inet_server_addr() AS h")).rows[0];
  console.log(`Database: ${db.d} as ${db.u} on ${db.h || "local socket"}${dryRun ? "  (DRY RUN: nothing is changed)" : ""}\n`);
  await client.query("SET statement_timeout = 0");

  const summary = { created: 0, exists: 0, skipped: 0, repaired: 0, failed: 0 };
  for (const ix of INDEXES) {
    const label = `${ix.name.padEnd(42)} ${ix.table}${ix.create}`;
    const cols = (await client.query(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`, [ix.table])).rows.map((r) => r.column_name);
    const missing = ix.cols.filter((c) => !cols.includes(c));
    if (cols.length === 0 || missing.length) {
      console.log(`SKIP     ${label}\n         (${cols.length === 0 ? "table does not exist" : "missing column " + missing.join(", ")})`);
      summary.skipped++; continue;
    }
    const existing = (await client.query(
      `SELECT c.relname AS name, i.indisvalid AS valid, pg_get_indexdef(i.indexrelid) AS def
         FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid
        WHERE i.indrelid = ('public.' || $1)::regclass`, [ix.table])).rows;
    const same = existing.find((e) => e.valid && (e.name === ix.name || norm(keyOf(e.def)) === norm(ix.key)));
    if (same) {
      console.log(`EXISTS   ${label}\n         (as ${same.name})`);
      summary.exists++; continue;
    }
    const broken = existing.find((e) => e.name === ix.name && !e.valid);
    if (broken) {
      console.log(`REPAIR   ${label}\n         (half-built index from an interrupted run: drop and build again)`);
      if (!dryRun) await client.query(`DROP INDEX CONCURRENTLY IF EXISTS public.${ix.name}`);
      summary.repaired++;
    }
    if (dryRun) { console.log(`WOULD    ${label}\n         for: ${ix.why}`); summary.created++; continue; }
    const t0 = Date.now();
    try {
      await client.query(`CREATE INDEX CONCURRENTLY IF NOT EXISTS ${ix.name} ON public.${ix.table} ${ix.create}`);
      console.log(`CREATED  ${label}  in ${((Date.now() - t0) / 1000).toFixed(1)} s\n         for: ${ix.why}`);
      summary.created++;
    } catch (e) {
      console.log(`FAILED   ${label}\n         ${e.message}  (run the script again to repair and retry)`);
      summary.failed++;
    }
  }
  console.log(`\n${dryRun ? "Would create" : "Created"}: ${summary.created}, already there: ${summary.exists}, skipped: ${summary.skipped}, repaired: ${summary.repaired}, failed: ${summary.failed}`);
  await client.end();
  if (summary.failed) process.exitCode = 1;
}

module.exports = { INDEXES };

if (require.main === module) {
  main().catch((e) => { console.error("qa-071-create-indexes failed:", e.message); process.exitCode = 1; });
}
