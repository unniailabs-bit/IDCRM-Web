// QA-044: dates in this app are India dates (IST, Asia/Kolkata). The servers run in UTC (Cloud Run), so
// "today" must never come from the server's local clock: between 00:00 and 05:30 IST the UTC date is still
// yesterday. Use these helpers for every business date (attendance, holidays, deadlines).
// (Same file in Web/backend and Web/mobile-backend.)
"use strict";

const INDIA_TZ = "Asia/Kolkata";

// Today's date in India as YYYY-MM-DD.
const indiaToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: INDIA_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

// A real calendar date written as YYYY-MM-DD (rejects "abc", "2026-02-30", "2026-1-5").
const isDateString = (v) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;

module.exports = { INDIA_TZ, indiaToday, isDateString };
