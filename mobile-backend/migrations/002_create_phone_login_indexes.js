const { QueryTypes } = require("sequelize");

const PHONE_EXPR = (column) =>
  `RIGHT(REGEXP_REPLACE(COALESCE(${column}, ''), '[^0-9]', '', 'g'), 10)`;

/**
 * Indexes to speed up phone-based login lookups.
 *
 * QA-070: these used to be partial indexes (WHERE phone IS NOT NULL AND TRIM(phone) <> '' ...).
 * The login queries do not repeat that condition, so PostgreSQL could never use them and every
 * parent login scanned all students. They are now plain expression indexes with the same names
 * as backend/scripts/qa-071-create-indexes.js, plus the mother's phone (parents log in with either).
 * Databases that already ran this migration are not changed by it (schema_migrations); there the
 * QA-071 script adds the usable indexes and scripts/qa-070-drop-partial-phone-indexes.js removes
 * the old partial ones.
 */
module.exports = {
  async up(sequelize) {
    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_teachers_phone_any
      ON teachers (${PHONE_EXPR("phone")})
    `);

    const parentTable = await sequelize.query(
      `SELECT to_regclass('public.parent_accounts') AS table_name`,
      { type: QueryTypes.SELECT },
    );
    if (parentTable[0]?.table_name) {
      await sequelize.query(`
        CREATE INDEX IF NOT EXISTS idx_parent_accounts_phone_any
        ON parent_accounts (${PHONE_EXPR("phone")})
      `);
    }

    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_student_forms_father_phone_any
      ON student_forms (${PHONE_EXPR("father_phone")})
    `);
    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_student_forms_mother_phone_any
      ON student_forms (${PHONE_EXPR("mother_phone")})
    `);

    console.log("  Phone login indexes created (if not present).");
  },
};
