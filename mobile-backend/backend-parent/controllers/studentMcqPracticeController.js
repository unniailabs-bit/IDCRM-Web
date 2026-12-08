const sequelize = require("../../config/db");

// QA-034: ids from the request must be whole positive numbers (Postgres integer range)
const MAX_ID = 2147483647;
const toId = (v) => {
  const s = typeof v === "number" ? String(v) : v;
  return typeof s === "string" && /^[1-9]\d{0,9}$/.test(s) && Number(s) <= MAX_ID ? Number(s) : null;
};
const MAX_PRACTICE_QUESTIONS = 500;

/**
 * START PRACTICE
 * Creates a new practice session.
 * QA-034: the app sends the quiz's question ids (`mcq_ids`); the session's total is the
 * number of those that are active questions of the student's own class. Without
 * `mcq_ids` (older callers) the total is all active questions of the class / material.
 */
exports.startPractice = async (req, res) => {
  try {
    const student = req.student;
    const { material_id, mcq_ids } = req.body || {};

    if (!student || !student.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized"
      });
    }

    const scope = {
      class_id: student.class_id,
      division_id: student.division_id,
      school_id: student.school_id
    };
    let total;

    if (mcq_ids !== undefined && mcq_ids !== null) {
      const ids = Array.isArray(mcq_ids) ? mcq_ids.map(toId) : [null];
      if (ids.length === 0 || ids.length > MAX_PRACTICE_QUESTIONS || ids.includes(null)) {
        return res.status(res.errorStatus(400)).json({
          success: false,
          message: "Invalid question list. Please go back and try again."
        });
      }
      const [row] = await sequelize.query(
        `
        SELECT COUNT(*)::int AS total
        FROM mcq_questions
        WHERE id IN (:ids)
          AND class_id = :class_id
          AND division_id = :division_id
          AND school_id = :school_id
          AND is_active = true
        `,
        { replacements: { ...scope, ids: [...new Set(ids)] }, type: sequelize.QueryTypes.SELECT }
      );
      total = row.total;
    } else {
      const materialId = material_id === undefined || material_id === null || material_id === "" ? null : toId(material_id);
      if (materialId === null && !(material_id === undefined || material_id === null || material_id === "")) {
        return res.status(res.errorStatus(400)).json({
          success: false,
          message: "Invalid material."
        });
      }
      const [row] = await sequelize.query(
        `
        SELECT COUNT(*)::int AS total
        FROM mcq_questions
        WHERE class_id = :class_id
          AND division_id = :division_id
          AND school_id = :school_id
          AND is_active = true
          ${materialId ? "AND material_id = :material_id" : ""}
        `,
        { replacements: { ...scope, material_id: materialId }, type: sequelize.QueryTypes.SELECT }
      );
      total = row.total;
    }

    if (total === 0) {
      return res.status(res.errorStatus(404)).json({
        success: false,
        message: "No practice questions are available for this topic."
      });
    }

    const [session] = await sequelize.query(
      `
      INSERT INTO mcq_practice_sessions
      (student_id, school_id, class_id, division_id, total_questions, started_at)
      VALUES (:student_id, :school_id, :class_id, :division_id, :total_questions, NOW())
      RETURNING id
      `,
      {
        replacements: {
          student_id: student.id,
          ...scope,
          total_questions: total
        },
        type: sequelize.QueryTypes.INSERT
      }
    );

    res.json({
      success: true,
      practice_id: session[0].id,
      total_questions: total
    });

  } catch (err) {
    console.error("Start Practice Error:", err);
    res.status(res.errorStatus(500)).json({
      success: false,
      message: "Could not start practice. Please try again."
    });
  }
};

/**
 * SUBMIT PRACTICE
 * Submits all answers at once.
 * QA-034: only the student's own, not yet submitted session; each question counts once;
 * only active questions of the student's class count; score = correct / session total
 * (unanswered questions count as not correct).
 */
exports.submitPractice = async (req, res) => {
  let transaction;
  try {
    const student = req.student;
    const { practice_id, answers } = req.body || {};

    if (!student || !student.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized"
      });
    }

    if (practice_id === undefined || practice_id === null || practice_id === "") {
      return res.status(res.errorStatus(400)).json({
        success: false,
        message: "Practice session ID is missing. Please restart."
      });
    }
    const practiceId = toId(practice_id);
    if (practiceId === null) {
      return res.status(res.errorStatus(400)).json({
        success: false,
        message: "Invalid practice session. Please restart."
      });
    }

    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(res.errorStatus(400)).json({
        success: false,
        message: "Please answer at least one question before submitting."
      });
    }
    if (answers.length > MAX_PRACTICE_QUESTIONS) {
      return res.status(res.errorStatus(400)).json({
        success: false,
        message: "Too many answers."
      });
    }

    // Each question once (the first answer wins)
    const answerById = new Map();
    for (const ans of answers) {
      const mcqId = ans && typeof ans === "object" ? toId(ans.mcq_id) : null;
      const selected = ans && typeof ans === "object" ? ans.selected_answer : undefined;
      if (mcqId === null || typeof selected !== "string" || selected.length > 255) {
        return res.status(res.errorStatus(400)).json({
          success: false,
          message: "Invalid answer data. Please try again."
        });
      }
      if (!answerById.has(mcqId)) answerById.set(mcqId, selected);
    }

    transaction = await sequelize.transaction();

    const [session] = await sequelize.query(
      `
      SELECT id, total_questions, completed_at
      FROM mcq_practice_sessions
      WHERE id = :practice_id AND student_id = :student_id
      FOR UPDATE
      `,
      {
        replacements: { practice_id: practiceId, student_id: student.id },
        type: sequelize.QueryTypes.SELECT,
        transaction
      }
    );

    if (!session) {
      await transaction.rollback();
      return res.status(res.errorStatus(404)).json({
        success: false,
        message: "Practice session not found. Please restart."
      });
    }
    if (session.completed_at) {
      await transaction.rollback();
      return res.status(res.errorStatus(409)).json({
        success: false,
        message: "This practice was already submitted."
      });
    }

    const totalQuestions = Number(session.total_questions) || 0;
    if (answerById.size > totalQuestions) {
      await transaction.rollback();
      return res.status(res.errorStatus(400)).json({
        success: false,
        message: "More answers than questions in this practice."
      });
    }

    const mcqs = await sequelize.query(
      `
      SELECT id, question, option_a, option_b, option_c, option_d, correct_answer, explanation
      FROM mcq_questions
      WHERE id IN (:ids)
        AND class_id = :class_id
        AND division_id = :division_id
        AND school_id = :school_id
        AND is_active = true
      `,
      {
        replacements: {
          ids: [...answerById.keys()],
          class_id: student.class_id,
          division_id: student.division_id,
          school_id: student.school_id
        },
        type: sequelize.QueryTypes.SELECT,
        transaction
      }
    );
    const mcqById = new Map(mcqs.map((m) => [Number(m.id), m]));

    let correct = 0;
    let wrong = 0;
    const results = [];

    for (const [mcqId, selected] of answerById) {
      const mcq = mcqById.get(mcqId);
      if (!mcq) {
        results.push({ mcq_id: mcqId, status: "not_found" });
        continue;
      }

      const isCorrect = mcq.correct_answer === selected;
      if (isCorrect) correct++;
      else wrong++;

      results.push({
        mcq_id: mcqId,
        question: mcq.question,
        option_a: mcq.option_a,
        option_b: mcq.option_b,
        option_c: mcq.option_c,
        option_d: mcq.option_d,
        selected_answer: selected,
        correct_answer: mcq.correct_answer,
        is_correct: isCorrect,
        explanation: mcq.explanation
      });
    }

    const unanswered = Math.max(totalQuestions - correct - wrong, 0);
    const percentage = totalQuestions > 0 ? ((correct / totalQuestions) * 100).toFixed(2) : "0.00";

    // Update session summary
    await sequelize.query(
      `
      UPDATE mcq_practice_sessions
      SET correct_answers = :correct,
          wrong_answers = :wrong,
          score_percentage = :percentage,
          completed_at = NOW()
      WHERE id = :practice_id
      `,
      {
        replacements: { correct, wrong, percentage, practice_id: practiceId },
        transaction
      }
    );

    // Save individual results for unique tracking
    for (const r of results) {
      if (r.status === "not_found") continue;
      await sequelize.query(
        `
        INSERT INTO mcq_practice_results (student_id, mcq_id, is_correct, updated_at)
        VALUES (:student_id, :mcq_id, :is_correct, NOW())
        ON CONFLICT (student_id, mcq_id)
        DO UPDATE SET is_correct = EXCLUDED.is_correct, updated_at = NOW()
        `,
        {
          replacements: { student_id: student.id, mcq_id: r.mcq_id, is_correct: r.is_correct },
          transaction
        }
      );
    }

    await transaction.commit();

    res.json({
      success: true,
      total: totalQuestions,
      total_questions: totalQuestions,
      answered: correct + wrong,
      correct,
      wrong,
      unanswered,
      percentage,
      results
    });

  } catch (err) {
    if (transaction && !transaction.finished) await transaction.rollback().catch(() => {});
    console.error("Submit Practice Error:", err);
    res.status(res.errorStatus(500)).json({
      success: false,
      message: "Could not submit answers. Please try again."
    });
  }
};

/**
 * PRACTICE HISTORY
 */
exports.getPracticeHistory = async (req, res) => {
  try {
    const student = req.student;

    if (!student || !student.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized"
      });
    }

    const history = await sequelize.query(
      `
      SELECT 
        id,
        total_questions,
        correct_answers,
        wrong_answers,
        score_percentage,
        started_at,
        completed_at
      FROM mcq_practice_sessions
      WHERE student_id = :student_id
      ORDER BY started_at DESC
      `,
      {
        replacements: { student_id: student.id },
        type: sequelize.QueryTypes.SELECT
      }
    );

    res.json({
      success: true,
      count: history.length,
      history
    });

  } catch (err) {
    console.error("Practice History Error:", err);
    res.status(res.errorStatus(500)).json({
      success: false,
      message: "Unable to load practice history. Please try again."
    });
  }
};

// -----------------------------
// Get MCQs grouped by Material
// + additionally return MCQs without material_id
//   (shown with created_at date/time)
// -----------------------------
exports.getMaterialWiseMcqs = async (req, res) => {
  try {
    const { id: student_id, class_id, division_id, school_id } = req.student;

    // 1. Calculate Overall Stats
    // Total MCQs available for the student
    const totalMcqsQuery = `
      SELECT COUNT(*)::int as count 
      FROM mcq_questions 
      WHERE class_id = :class_id 
      AND division_id = :division_id 
      AND school_id = :school_id 
      AND is_active = true
    `;

    // Total Attempted and Accuracy from unique results tracking table
    const practiceStatsQuery = `
      SELECT 
        COUNT(*)::int as total_attempted,
        COUNT(*) FILTER (WHERE is_correct = true)::int as total_correct
      FROM mcq_practice_results
      WHERE student_id = :student_id
    `;

    const [totalMcqsResult] = await sequelize.query(totalMcqsQuery, {
      replacements: { class_id, division_id, school_id },
      type: sequelize.QueryTypes.SELECT
    });

    const [practiceStats] = await sequelize.query(practiceStatsQuery, {
      replacements: { student_id },
      type: sequelize.QueryTypes.SELECT
    });

    const total_mcqs_overall = totalMcqsResult.count || 0;
    const total_attempted_overall = practiceStats.total_attempted || 0;
    const total_correct_overall = practiceStats.total_correct || 0;

    const accuracy_overall = total_attempted_overall > 0
      ? ((total_correct_overall / total_attempted_overall) * 100).toFixed(2)
      : "0.00";

    // 2. Get Material-wise Data (for MCQs that have material_id)
    const materialQuery = `
      SELECT 
        m.id AS material_id,
        m.title AS material_title,
        m.subject_id,
        s.subject_name AS material_subject,
        m.material_type,
        COUNT(DISTINCT q.id)::int AS total_mcqs,
        COUNT(DISTINCT r.id)::int AS attempted,         
        CASE 
          WHEN COUNT(DISTINCT r.id) > 0 THEN 
            ROUND((COUNT(DISTINCT r.id) FILTER (WHERE r.is_correct = true) * 100.0 / NULLIF(COUNT(DISTINCT r.id), 0)), 2)::text
          ELSE '0.00' 
        END AS avg_accuracy, 
        COALESCE(
          json_agg(
            DISTINCT jsonb_build_object(
              'id', q.id,
              'question', q.question,
              'option_a', q.option_a,
              'option_b', q.option_b,
              'option_c', q.option_c,
              'option_d', q.option_d,
              'correct_answer', q.correct_answer,
              'explanation', q.explanation,
              'image_url', q.image_url
            )
          ),
          '[]'
        ) AS mcqs
      FROM materials m
      JOIN mcq_questions q ON q.material_id = m.id AND q.is_active = true
      LEFT JOIN teacher_subjects s ON m.subject_id = s.id
      LEFT JOIN mcq_practice_results r ON r.mcq_id = q.id AND r.student_id = :student_id
      WHERE m.class_id = :class_id 
        AND m.division_id = :division_id 
        AND m.school_id = :school_id
      GROUP BY m.id, s.subject_name
      ORDER BY m.created_at DESC
    `;

    const materials = await sequelize.query(materialQuery, {
      replacements: { class_id, division_id, school_id, student_id },
      type: sequelize.QueryTypes.SELECT
    });

    // 3. MCQs without material_id (material_id IS NULL)
    //    These will be shown with created_at (date & time).
    const unassignedQuery = `
      SELECT 
        q.id,
        q.subject_id,
        s.subject_name,
        q.title,
        q.question,
        q.option_a,
        q.option_b,
        q.option_c,
        q.option_d,
        q.correct_answer,
        q.explanation,
        q.image_url,
        q.created_at
      FROM mcq_questions q
      LEFT JOIN teacher_subjects s ON q.subject_id = s.id
      WHERE q.class_id = :class_id 
        AND q.division_id = :division_id 
        AND q.school_id = :school_id
        AND q.is_active = true
        AND q.material_id IS NULL
      ORDER BY q.created_at DESC, q.id ASC
    `;

    const unassignedMcqs = await sequelize.query(unassignedQuery, {
      replacements: { class_id, division_id, school_id },
      type: sequelize.QueryTypes.SELECT
    });

    // 4. Group unassigned MCQs by title
    const unassignedGroupedMap = {};
    for (const row of unassignedMcqs) {
      const title = row.title || (row.subject_name ? `${row.subject_name} Practice` : "General Practice");
      const groupKey = `${title}_${row.subject_id || "general"}`;

      if (!unassignedGroupedMap[groupKey]) {
        unassignedGroupedMap[groupKey] = {
          title: title,
          subject_name: row.subject_name || "General",
          subject_id: row.subject_id || null,
          created_at: row.created_at,
          mcqs: []
        };
      }

      // Also clean up individual mcq object
      row.subject_name = row.subject_name || "General";
      unassignedGroupedMap[groupKey].mcqs.push(row);
    }

    const unassignedMcqsGrouped = Object.values(unassignedGroupedMap).sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    );

    return res.json({
      success: true,
      overall_stats: {
        total_mcqs: total_mcqs_overall,
        total_attempted: total_attempted_overall,
        average_accuracy_percentage: accuracy_overall
      },
      materials,
      // Grouped by created_at: each group = same date-time
      unassigned_mcqs: unassignedMcqsGrouped
    });

  } catch (error) {
    console.error("Get Material Wise MCQs Error:", error);
    return res.status(res.errorStatus(500)).json({ success: false, message: "Unable to load MCQ questions. Please try again." });
  }
};
