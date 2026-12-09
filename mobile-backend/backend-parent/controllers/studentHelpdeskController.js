const sequelize = require("../../config/db");
const { QueryTypes } = require("sequelize");
const fs = require("fs");

// QA-038: limits for a parent's ticket (subject/category are VARCHAR(255) columns)
const TICKET_LIMITS = { category: 100, subject: 255, description: 5000 };
const TICKET_STATUS_OPEN = "open";

// A request that is refused must not leave its uploaded file behind
const dropUpload = (req) => {
  if (req.file?.path) fs.unlink(req.file.path, () => {});
};

// ===================================
// STUDENT → RAISE HELP DESK TICKET
// ===================================
exports.raiseTicket = async (req, res) => {
  try {
    const student = req.parent; // from parentAuth

    if (!student || !student.id || !student.school_id) {
      dropUpload(req);
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Student not found"
      });
    }

    // QA-038: text fields only, trimmed, within the column sizes
    const fields = {};
    for (const name of ["category", "subject", "description"]) {
      const value = req.body?.[name];
      fields[name] = typeof value === "string" ? value.trim() : "";
    }
    const { category, subject, description } = fields;

    if (!category || !subject || !description) {
      dropUpload(req);
      return res.status(res.errorStatus(400)).json({
        success: false,
        message: "Category, subject and description are required."
      });
    }
    for (const [name, max] of Object.entries(TICKET_LIMITS)) {
      if (fields[name].length > max) {
        dropUpload(req);
        return res.status(res.errorStatus(400)).json({
          success: false,
          message: `The ${name} is too long (at most ${max} characters).`
        });
      }
    }

    // Optional image
    const attachment = req.file
      ? `/uploads/helpdesk/${req.file.filename}`
      : null;

    await sequelize.query(
      `
      INSERT INTO helpdesk_tickets
      (student_id, school_id, category, subject, description, attachment, status)
      VALUES
      (:student_id, :school_id, :category, :subject, :description, :attachment, :status)
      `,
      {
        replacements: {
          student_id: student.id,
          school_id: student.school_id,
          category,
          subject,
          description,
          attachment,
          status: TICKET_STATUS_OPEN
        },
        type: QueryTypes.INSERT
      }
    );

    return res.status(201).json({
      success: true,
      message: "Ticket raised successfully"
    });

  } catch (error) {
    dropUpload(req);
    console.error("Raise Ticket Error:", error);
    return res.status(res.errorStatus(500)).json({
      success: false,
      message: "Could not raise ticket. Please try again."
    });
  }
};

// ===================================
// STUDENT → GET MY TICKETS
// ===================================
exports.getMyTickets = async (req, res) => {
  try {
    const student = req.parent; // from parentAuth

    if (!student || !student.id) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Student not found"
      });
    }

    const baseUrl =
      process.env.BACKEND_URL ||
      `${req.protocol}://${req.get("host")}`;

    const tickets = await sequelize.query(
      `
      SELECT * 
      FROM helpdesk_tickets 
      WHERE student_id = :student_id
      ORDER BY created_at DESC
      `,
      {
        replacements: { student_id: student.id },
        type: QueryTypes.SELECT
      }
    );

    const result = tickets.map(ticket => ({
      ...ticket,
      status: ticket.status || TICKET_STATUS_OPEN, // QA-038: a ticket without a status is open
      attachment: ticket.attachment ? `${baseUrl}${ticket.attachment}` : null
    }));

    return res.status(200).json({
      success: true,
      count: result.length,
      data: result
    });

  } catch (error) {
    console.error("Get My Tickets Error:", error);
    return res.status(res.errorStatus(500)).json({
      success: false,
      message: "Unable to load your tickets. Please try again."
    });
  }
};
