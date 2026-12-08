// QA-066: keep personal data out of logs. Use these whenever a log line needs to say WHO.
// maskPhone("9876543210") -> "******3210"   maskEmail("asha.k@school.in") -> "a***@school.in"
function maskPhone(phone) {
  const d = String(phone || "").replace(/\D/g, "");
  if (!d) return "(none)";
  return d.length <= 4 ? "****" : "*".repeat(Math.min(d.length - 4, 6)) + d.slice(-4);
}

function maskEmail(email) {
  const s = String(email || "").trim();
  const at = s.lastIndexOf("@");
  if (at < 1) return s ? "***" : "(none)";
  return s[0] + "***" + s.slice(at);
}

module.exports = { maskPhone, maskEmail };
