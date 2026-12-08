// QA-060: for school-admin routes with :school_id in the URL. Use AFTER verifySchoolAdmin.
// The school in the URL must be the admin's own school (from the token); otherwise 403 and the
// handler (and any upload middleware after this) never runs.
module.exports = function ownSchoolParam(req, res, next) {
  const fromUrl = String(req.params.school_id ?? "");
  if (/^\d+$/.test(fromUrl) && Number(fromUrl) === Number(req.user?.school_id)) return next();
  return res.status(403).json({ success: false, message: "You can only access your own school" });
};
