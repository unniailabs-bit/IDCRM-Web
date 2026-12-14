// QA-044: dates in this app are India dates (IST, Asia/Kolkata). The servers run in UTC (Cloud Run), so
// "today" must never come from the server's local clock: between 00:00 and 05:30 IST the UTC date is still
// yesterday. Use these helpers for every business date (attendance, holidays, deadlines).
// (Same file in Web/backend and Web/mobile-backend.)
"use strict";

const INDIA_TZ = "Asia/Kolkata";

// Today's date in India as YYYY-MM-DD (`now` only for tests).
const indiaToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: INDIA_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

// NEW-16: India is UTC+05:30 all year (no daylight saving).
const INDIA_OFFSET_MS = 330 * 60 * 1000;

// The India calendar parts of an instant: { year, month (1-12), day, weekday (0 = Sunday) }.
const indiaParts = (now = new Date()) => {
  const d = new Date(now.getTime() + INDIA_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), weekday: d.getUTCDay() };
};

// The instant an India calendar day starts (month 1-12; day and month may overflow, as with Date.UTC).
const indiaMidnight = (year, month, day) => new Date(Date.UTC(year, month - 1, day) - INDIA_OFFSET_MS);

// SQL: today's India date, whatever the session time zone (the app's database sessions run in UTC).
const INDIA_TODAY_SQL = "(NOW() AT TIME ZONE 'Asia/Kolkata')::date";

// SQL: the India date of a `timestamp without time zone` column holding UTC times (how this app stores them).
const indiaDateSql = (col) => `DATE((${col} AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata')`;

// A real calendar date written as YYYY-MM-DD (rejects "abc", "2026-02-30", "2026-1-5").
const isDateString = (v) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

module.exports = { INDIA_TZ, indiaToday, isDateString, indiaParts, indiaMidnight, INDIA_TODAY_SQL, indiaDateSql };
