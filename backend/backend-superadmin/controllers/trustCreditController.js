const sequelize = require("../../config/db");
const { QueryTypes } = require("sequelize");

// QA-017: add / deduct / edit used to trust the request body: a missing or non-numeric `credit` became NaN
// in the SQL (500), "add" accepted negative numbers, decimals were rounded by the INTEGER column but logged
// as sent, and big numbers overflowed (500). Each change also read the balance, computed the new one in JS
// and wrote it back with no lock, so a top-up during ID generation (which locks the trust row) could undo
// that generation's deduction, and the balance and its history row were saved separately.
// Now: `credit` must be a whole number (1+; 0+ for edit), the balance stays within 0..MAX_CREDIT, and every
// change runs in one transaction that locks the trust row (same lock as ID generation).
const MAX_CREDIT = 2147483647; // trusts.credit is INTEGER
const MAX_REASON = 500;

// A whole number given as a JSON number or a numeric string; null when it is anything else.
function parseCredit(value, allowZero) {
  const s = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  if (n > MAX_CREDIT || (!allowZero && n === 0)) return null;
  return n;
}

const OPS = {
  add: {
    allowZero: false,
    invalid: "❌ Credit must be a whole number greater than 0.",
    newBalance: (old, n) => old + n,
    ok: "✅ Credit added successfully",
    fail: "❌ Failed to add credit",
    log: "Add Credit Error:",
  },
  deduct: {
    allowZero: false,
    invalid: "❌ Please provide a valid credit amount to deduct.",
    newBalance: (old, n) => old - n,
    ok: "✅ Credit deducted successfully",
    fail: "❌ Failed to deduct credit",
    log: "Deduct Credit Error:",
  },
  edit: {
    allowZero: true,
    invalid: "❌ Credit must be a whole number (0 or more).",
    newBalance: (old, n) => n,
    ok: "✏️ Credit edited successfully",
    fail: "❌ Failed to update credit",
    log: "Edit Credit Error:",
  },
};

async function changeCredit(type, req, res) {
  const op = OPS[type];
  const trust_id = Number(req.params.trust_id); // numeric (QA-016 check on the route)
  const { credit } = req.body || {};
  const amount = parseCredit(credit, op.allowZero);
  if (amount === null) {
    return res.status(400).json({ success: false, message: op.invalid });
  }
  let reason = req.body?.reason;
  if (reason === undefined || reason === null) reason = null;
  else if (typeof reason !== "string" || reason.length > MAX_REASON) {
    return res.status(400).json({ success: false, message: `❌ Reason must be text of at most ${MAX_REASON} characters.` });
  }
  const adminId = req.user.id; // a super admin (verifySuperAdmin)

  const transaction = await sequelize.transaction();
  try {
    const trust = await sequelize.query(
      "SELECT id, credit FROM trusts WHERE id = :trust_id FOR UPDATE",
      { replacements: { trust_id }, type: QueryTypes.SELECT, transaction }
    );
    if (trust.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ success: false, message: "❌ Trust not found" });
    }

    const oldCredit = Number(trust[0].credit) || 0;
    const newCredit = op.newBalance(oldCredit, amount);
    if (newCredit < 0) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: "❌ Insufficient credits. Balance cannot be negative." });
    }
    if (newCredit > MAX_CREDIT) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: `❌ Credit balance cannot be more than ${MAX_CREDIT}.` });
    }

    await sequelize.query(
      "UPDATE trusts SET credit = :newCredit, credit_reason = :reason WHERE id = :trust_id",
      { replacements: { newCredit, reason, trust_id }, type: QueryTypes.UPDATE, transaction }
    );
    await sequelize.query(
      `INSERT INTO trust_credit_transactions
       (trust_id, amount, previous_credit, new_credit, reason, type, created_by, "createdAt", "updatedAt")
       VALUES (:trust_id, :amount, :prev, :newC, :reason, :type, :adminId, NOW(), NOW())`,
      {
        replacements: { trust_id, amount, prev: oldCredit, newC: newCredit, reason, type, adminId },
        type: QueryTypes.INSERT,
        transaction,
      }
    );
    await transaction.commit();

    return res.status(200).json({ success: true, message: op.ok, data: { trust_id, newCredit, reason } });
  } catch (error) {
    if (!transaction.finished) await transaction.rollback().catch(() => {});
    console.log(op.log, error);
    return res.status(500).json({ success: false, message: op.fail });
  }
}

// ---------------- ADD CREDIT ----------------
exports.addCredit = (req, res) => changeCredit("add", req, res);

// ---------------- DEDUCT CREDIT ----------------
exports.deductCredit = (req, res) => changeCredit("deduct", req, res);

// ---------------- EDIT CREDIT (sets the balance) ----------------
exports.editCredit = (req, res) => changeCredit("edit", req, res);

// ---------------- GET CURRENT CREDIT (FINAL SUMMARY) ----------------
exports.getCredit = async (req, res) => {
  try {
    const data = await sequelize.query(
      `
      SELECT
        tr.id                                   AS "trustId",
        tr.trust_name                          AS "trustName",
        tr.credit                              AS "remaining",

        COALESCE(
          SUM(
            CASE 
              WHEN tct.type = 'use' THEN tct.amount 
              ELSE 0 
            END
          ), 
          0
        )                                       AS "used",

        (
          tr.credit +
          COALESCE(
            SUM(
              CASE 
                WHEN tct.type = 'use' THEN tct.amount 
                ELSE 0 
              END
            ), 
            0
          )
        )                                       AS "totalCredits",

        MAX(
          CASE 
            WHEN tct.type IN ('add', 'edit') 
            THEN tct."createdAt"
            ELSE NULL
          END
        )                                       AS "lastUpdatedAt"

      FROM trusts tr
      LEFT JOIN trust_credit_transactions tct 
        ON tct.trust_id = tr.id

      GROUP BY tr.id, tr.trust_name, tr.credit
      ORDER BY tr.id DESC
      `,
      { type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      success: true,
      message: "📌 Trust credit summary fetched successfully",
      data,
    });

  } catch (error) {
    console.log("Get Credit Error:", error);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to fetch credit summary",
    });
  }
};


// ---------------- GET CREDIT HISTORY (SUPER ADMIN ONLY: ADD & EDIT) ----------------
exports.getCreditHistory = async (req, res) => {
  try {
    const history = await sequelize.query(
      `
      SELECT
        tct."createdAt"       AS "dateTime",
        tr.trust_name         AS "trustName",
        tct.type              AS "type",
        tct.amount            AS "credits",
        tct.reason            AS "reason",
        'Super Admin'         AS "performedBy"
      FROM trust_credit_transactions tct
      INNER JOIN trusts tr 
        ON tr.id = tct.trust_id
      WHERE tct.type IN ('add', 'edit', 'deduct')
      ORDER BY tct."createdAt" DESC
      `,
      { type: QueryTypes.SELECT }
    );

    return res.status(200).json({
      success: true,
      message: "📜 Super Admin credit history fetched successfully",
      data: history,
    });

  } catch (error) {
    console.log("Credit History Error:", error);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to fetch credit history",
    });
  }
};

// ---------------- GET TRUST MESSAGES FOR SUPER ADMIN ----------------
exports.getTrustMessagesForSuperAdmin = async (req, res) => {
  try {
    const trust_id = req.query.trust_id ? parseInt(req.query.trust_id) : null;
    const status = req.query.status || "pending"; // Default to 'pending' as requested

    let query = `
      SELECT
        ttsm.id,
        ttsm.trust_id,
        tr.trust_name,
        ttsm.credit_amount,
        ttsm.message,
        ttsm.status,
        ttsm.created_at
      FROM trust_to_superadmin_messages ttsm
      INNER JOIN trusts tr ON tr.id = ttsm.trust_id
    `;

    const replacements = {};
    const whereConditions = [];

    if (trust_id) {
      whereConditions.push("ttsm.trust_id = :trust_id");
      replacements.trust_id = trust_id;
    }

    if (status) {
      whereConditions.push("ttsm.status = :status");
      replacements.status = status;
    }

    if (whereConditions.length > 0) {
      query += " WHERE " + whereConditions.join(" AND ");
    }

    query += " ORDER BY ttsm.created_at DESC";

    const messages = await sequelize.query(query, {
      replacements,
      type: QueryTypes.SELECT,
    });

    return res.status(200).json({
      success: true,
      message: "📌 Trust messages fetched successfully",
      data: messages,
    });

  } catch (error) {
    console.log("Get Trust Messages Error:", error);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to fetch trust messages",
    });
  }
};

// ---------------- UPDATE TRUST MESSAGE STATUS (APPROVE/REJECT) ----------------
exports.updateTrustMessageStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'Approved' or 'Rejected'

    if (!['Approved', 'Rejected', 'pending'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "❌ Invalid status. Use 'Approved', 'Rejected', or 'pending'",
      });
    }

    const [updated] = await sequelize.query(
      `UPDATE trust_to_superadmin_messages 
       SET status = :status, updated_at = NOW() 
       WHERE id = :id 
       RETURNING *`,
      {
        replacements: { id, status },
        type: QueryTypes.UPDATE,
      }
    );

    if (!updated || updated.length === 0) {
      return res.status(404).json({
        success: false,
        message: "❌ Message not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `✅ Message status updated to ${status}`,
      data: updated[0],
    });

  } catch (error) {
    console.log("Update Trust Message Status Error:", error);
    return res.status(500).json({
      success: false,
      message: "❌ Failed to update message status",
    });
  }
};
