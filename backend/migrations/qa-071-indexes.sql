-- QA-071: indexes for the hot queries. Generated from scripts/qa-071-create-indexes.js (keep them in step).
-- Prefer the script: it skips indexes that already exist under another name, repairs half-built ones and
-- skips missing tables. If you run this file by hand: run each statement on its own (NOT inside a transaction;
-- CREATE INDEX CONCURRENTLY refuses to run in one). If a statement fails, run DROP INDEX CONCURRENTLY <name>; and retry it.

-- school student lists, dashboard counts, teacher attendance summary
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_student_forms_school_class_div_roll ON public.student_forms (school_id, class_id, division_id, roll_number);

-- teacher class lists ('my division' students)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_student_forms_division_status ON public.student_forms (division_id, status);

-- web teacher dashboard / student lists (forms filled in by a teacher)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_student_forms_teacher_status ON public.student_forms (teacher_id, status);

-- public QR / ID card verify
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_student_forms_form_token ON public.student_forms (form_token);

-- parent login lookup (the existing partial index is not usable by the query, QA-070)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_student_forms_father_phone_any ON public.student_forms ((right(regexp_replace(coalesce(father_phone, ''), '[^0-9]', '', 'g'), 10)));

-- parent login lookup (mother's number)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_student_forms_mother_phone_any ON public.student_forms ((right(regexp_replace(coalesce(mother_phone, ''), '[^0-9]', '', 'g'), 10)));

-- parent login: linking a parent's students by phone OR email (one unindexed OR branch scans all students)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_student_forms_father_email_lower ON public.student_forms ((lower(father_email)));

-- teacher / unified login lookup (the existing partial index is not usable by the query, QA-070)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teachers_phone_any ON public.teachers ((right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10)));

-- parent login lookup (the existing partial index is not usable by the query, QA-070)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_parent_accounts_phone_any ON public.parent_accounts ((right(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g'), 10)));

-- 'my divisions' sub-queries (teacher screens)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_divisions_teacher_id ON public.divisions (teacher_id);

-- divisions of a class
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_divisions_class_id ON public.divisions (class_id);

-- classes of a school
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_classes_school_id ON public.classes (school_id);

-- teachers of a school
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_teachers_school_id ON public.teachers (school_id);

-- parent announcement feed
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_notifications_school_class_created ON public.notifications (school_id, class_id, created_at DESC);

-- parent materials feed
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_materials_class_school_created ON public.materials (class_id, school_id, created_at DESC);

-- parent MCQ feed (school) and MCQ practice (school + class)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_mcq_questions_school_class ON public.mcq_questions (school_id, class_id);

-- teacher-parent chat
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_tsm_student_teacher_created ON public.teacher_student_messages (student_id, teacher_id, created_at);

