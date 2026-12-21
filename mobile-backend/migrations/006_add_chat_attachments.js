// NEW-37: one optional file per chat message. Existing messages are not changed.
module.exports = {
  async up(sequelize) {
    await sequelize.query(`
      ALTER TABLE teacher_student_messages
        ADD COLUMN IF NOT EXISTS attachment_path VARCHAR(255) NULL,
        ADD COLUMN IF NOT EXISTS attachment_name VARCHAR(150) NULL,
        ADD COLUMN IF NOT EXISTS attachment_type VARCHAR(20) NULL,
        ADD COLUMN IF NOT EXISTS attachment_size INTEGER NULL,
        ADD COLUMN IF NOT EXISTS attachment_delete_at DATE NULL
    `);
    await sequelize.query(`
      CREATE INDEX IF NOT EXISTS idx_tsm_attachment_delete_at
      ON teacher_student_messages(attachment_delete_at)
      WHERE attachment_path IS NOT NULL
    `);
  }
};
