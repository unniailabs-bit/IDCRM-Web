const { QueryTypes } = require("sequelize");
const sequelize = require("../../config/db");

/**
 * NEW-04: rename a subject for THIS school only.
 * The subject list is shared by all schools, and each teacher's subject is stored as text. The old global
 * rename (super admin only since QA-008) changed the subject of teachers in every school. Here a school
 * admin changes it only on their own school's teachers; the new name is added to the shared list if it is
 * not there yet (an existing name is reused, with its spelling); the old name stays for the other schools.
 *
 * POST /api/school/subjects/rename   Body: { from, to }
 * Answer: { success, data: { subject: {id, name, ...}, teachers_updated } }
 */
exports.renameSubjectForSchool = async (req, res) => {
  const schoolId = req.user?.school_id;
  if (!schoolId) return res.status(401).json({ success: false, message: "Unauthorized" });

  const { from, to } = req.body || {};
  if (typeof from !== "string" || !from.trim() || typeof to !== "string" || !to.trim()) {
    return res.status(400).json({ success: false, message: "Both the current and the new subject name are required" });
  }
  const oldName = from.trim();
  const newName = to.trim().replace(/\s+/g, " ");
  if (newName.length > 100) {
    return res.status(400).json({ success: false, message: "The subject name can have at most 100 characters" });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      // reuse a subject that already has this name (any capitals), otherwise add it to the shared list
      let [subject] = await sequelize.query(
        `SELECT id, name, description, created_at, updated_at FROM subjects WHERE LOWER(name) = LOWER(:name) ORDER BY id LIMIT 1`,
        { replacements: { name: newName }, type: QueryTypes.SELECT, transaction },
      );
      if (subject && subject.name === oldName) {
        const error = new Error(`"${oldName}" is already the name in the subject list`);
        error.statusCode = 400;
        throw error;
      }
      if (!subject) {
        const [rows] = await sequelize.query(
          `INSERT INTO subjects (name, created_at, updated_at) VALUES (:name, NOW(), NOW())
           RETURNING id, name, description, created_at, updated_at`,
          { replacements: { name: newName }, type: QueryTypes.INSERT, transaction },
        );
        subject = Array.isArray(rows) ? rows[0] : rows;
      }

      const [, updated] = await sequelize.query(
        `UPDATE teachers SET subject = :name, updated_at = NOW()
          WHERE school_id = :schoolId AND LOWER(TRIM(subject)) = LOWER(:oldName)`,
        { replacements: { name: subject.name, schoolId, oldName }, type: QueryTypes.UPDATE, transaction },
      );
      return { subject, teachers_updated: typeof updated === "number" ? updated : updated?.rowCount || 0 };
    });

    return res.status(200).json({
      success: true,
      message: `Subject renamed for ${result.teachers_updated} teacher(s) in your school`,
      data: result,
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("Rename Subject For School Error:", error.message);
    return res.status(500).json({ success: false, message: "Server error while renaming the subject" });
  }
};
