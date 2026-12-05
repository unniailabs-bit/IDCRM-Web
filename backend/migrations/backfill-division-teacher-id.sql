-- =====================================================================
-- Backfill divisions.teacher_id for divisions assigned by name only
-- =====================================================================
-- Problem: some divisions have class_teacher = '<name>' but teacher_id NULL.
-- Since c59f1b0 the teacher can see these classes in their class list, but
-- the Students, Attendance and Form Link screens still look divisions up by
-- teacher_id only, so students in these divisions stay invisible to them.
--
-- A division is linked ONLY when all of these hold:
--   * exactly one ACTIVE teacher in the same school has that name
--     (case- and whitespace-insensitive)
--   * that teacher is not already linked (teacher_id) to another division
--   * no other name-only division in the school names the same teacher
-- Every other row is reported and left untouched, for manual fixing in
-- Class Management. This keeps the "one teacher, one class" rule.
--
-- HOW TO RUN (psql):
--   1. Run STEP 1 alone and review the report.
--   2. Run STEP 2. It ends inside an open transaction: check the output,
--      then type COMMIT; (or ROLLBACK; to undo).
--   STEP 3 undoes a committed run, using the backup table from STEP 2.
-- Safe to re-run: linked rows no longer have teacher_id NULL.
-- =====================================================================


-- ---------------------------------------------------------------------
-- STEP 1 - Read-only report
-- ---------------------------------------------------------------------
WITH name_only AS (
  SELECT d.id AS division_id, c.school_id, d.class_name, d.division_name,
         d.class_teacher, LOWER(TRIM(d.class_teacher)) AS name_key
  FROM divisions d
  JOIN classes c ON c.id = d.class_id
  WHERE d.teacher_id IS NULL
    AND NULLIF(TRIM(d.class_teacher), '') IS NOT NULL
),
matches AS (
  SELECT n.division_id,
         COUNT(t.id) FILTER (WHERE t.status = 'Active')  AS active_matches,
         COUNT(t.id) FILTER (WHERE t.status <> 'Active' OR t.status IS NULL) AS inactive_matches,
         MIN(t.id)   FILTER (WHERE t.status = 'Active')  AS teacher_id
  FROM name_only n
  LEFT JOIN teachers t
    ON t.school_id = n.school_id AND LOWER(TRIM(t.name)) = n.name_key
  GROUP BY n.division_id
),
classified AS (
  SELECT n.*, m.teacher_id, m.active_matches, m.inactive_matches,
         CASE
           WHEN m.active_matches = 0 AND m.inactive_matches > 0 THEN 'SKIP_TEACHER_INACTIVE'
           WHEN m.active_matches = 0                          THEN 'SKIP_NO_MATCHING_TEACHER'
           WHEN m.active_matches > 1                          THEN 'SKIP_SEVERAL_TEACHERS_SAME_NAME'
           WHEN EXISTS (SELECT 1 FROM divisions d2 WHERE d2.teacher_id = m.teacher_id)
                                                              THEN 'SKIP_TEACHER_ALREADY_HAS_DIVISION'
           WHEN COUNT(*) OVER (PARTITION BY n.school_id, n.name_key) > 1
                                                              THEN 'SKIP_NAMED_ON_SEVERAL_DIVISIONS'
           ELSE 'WILL_LINK'
         END AS outcome
  FROM name_only n
  JOIN matches m USING (division_id)
)
SELECT outcome, school_id, division_id, class_name, division_name,
       class_teacher,
       CASE WHEN outcome = 'WILL_LINK' THEN teacher_id END AS teacher_id_to_set
FROM classified
ORDER BY outcome DESC, school_id, class_name, division_name;

-- For totals only, replace the final SELECT above with:
--   SELECT outcome, COUNT(*) FROM classified GROUP BY outcome ORDER BY outcome;


-- ---------------------------------------------------------------------
-- STEP 2 - Backfill (leaves the transaction open for review)
-- ---------------------------------------------------------------------
BEGIN;

CREATE TABLE IF NOT EXISTS divisions_teacher_backfill_20261205 (
  division_id       BIGINT PRIMARY KEY,
  old_teacher_id    BIGINT,
  old_class_teacher TEXT,
  new_teacher_id    BIGINT,
  backfilled_at     TIMESTAMPTZ DEFAULT NOW()
);

WITH name_only AS (
  SELECT d.id AS division_id, c.school_id, d.class_teacher,
         LOWER(TRIM(d.class_teacher)) AS name_key
  FROM divisions d
  JOIN classes c ON c.id = d.class_id
  WHERE d.teacher_id IS NULL
    AND NULLIF(TRIM(d.class_teacher), '') IS NOT NULL
),
matches AS (
  SELECT n.division_id, n.school_id, n.name_key, n.class_teacher,
         COUNT(t.id) AS active_matches,
         MIN(t.id)   AS teacher_id,
         MIN(t.name) AS teacher_name
  FROM name_only n
  JOIN teachers t
    ON t.school_id = n.school_id
   AND LOWER(TRIM(t.name)) = n.name_key
   AND t.status = 'Active'
  GROUP BY n.division_id, n.school_id, n.name_key, n.class_teacher
),
safe AS (
  SELECT m.*
  FROM (
    SELECT m.*, COUNT(*) OVER (PARTITION BY m.school_id, m.name_key) AS divs_naming_teacher
    FROM matches m
  ) m
  WHERE m.active_matches = 1
    AND m.divs_naming_teacher = 1
    AND NOT EXISTS (SELECT 1 FROM divisions d2 WHERE d2.teacher_id = m.teacher_id)
),
backup AS (
  INSERT INTO divisions_teacher_backfill_20261205
         (division_id, old_teacher_id, old_class_teacher, new_teacher_id)
  SELECT division_id, NULL, class_teacher, teacher_id FROM safe
  ON CONFLICT (division_id) DO NOTHING
  RETURNING division_id
)
UPDATE divisions d
   SET teacher_id    = s.teacher_id,
       class_teacher = s.teacher_name,   -- canonical spelling, as updateDivision does
       updated_at    = NOW()
  FROM safe s
 WHERE d.id = s.division_id
   AND d.teacher_id IS NULL
RETURNING d.id AS division_id, d.class_name, d.division_name,
          d.class_teacher, d.teacher_id;

-- Sanity checks before COMMIT - both should return 0 rows:
-- a teacher linked to more than one division
SELECT teacher_id, COUNT(*) FROM divisions
 WHERE teacher_id IS NOT NULL GROUP BY teacher_id HAVING COUNT(*) > 1;
-- a division linked to a teacher from another school
SELECT d.id FROM divisions d
  JOIN classes c ON c.id = d.class_id
  JOIN teachers t ON t.id = d.teacher_id
 WHERE t.school_id <> c.school_id;

-- Now type:  COMMIT;   or   ROLLBACK;


-- ---------------------------------------------------------------------
-- STEP 3 - Undo a committed backfill (only if needed)
-- ---------------------------------------------------------------------
-- BEGIN;
-- UPDATE divisions d
--    SET teacher_id    = b.old_teacher_id,
--        class_teacher = b.old_class_teacher,
--        updated_at    = NOW()
--   FROM divisions_teacher_backfill_20261205 b
--  WHERE d.id = b.division_id
--    AND d.teacher_id = b.new_teacher_id;   -- skip rows edited since
-- COMMIT;
-- DROP TABLE divisions_teacher_backfill_20261205;   -- once no longer needed
