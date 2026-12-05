function isValidAutoDeleteDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    return false;
  }

  // Compare against today's date in India, not UTC
  return value >= new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

module.exports = { isValidAutoDeleteDate };