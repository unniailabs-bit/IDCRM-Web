const sequelize = require('../../config/db');
const { QueryTypes } = require('sequelize');

// NEW-17: the school can answer the parent when it closes a ticket (optional, plain text).
const REPLY_MAX = 2000;

exports.getHelpdeskTickets = async (req, res) => {
  try {
    const schoolId = Number(req.user?.school_id);
    if (!Number.isSafeInteger(schoolId) || schoolId <= 0) {
      return res.status(401).json({ success: false, message: 'School information not found.' });
    }

    const requestedPage = Number.parseInt(req.query.page, 10);
    const requestedLimit = Number.parseInt(req.query.limit, 10);
    const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const limit = Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 100)
      : 10;
    const offset = (page - 1) * limit;

    const [tickets, countResult] = await Promise.all([
      sequelize.query(
        `SELECT ticket.id, ticket.student_id, ticket.category, ticket.subject,
                ticket.description, ticket.attachment, COALESCE(ticket.status, 'open') AS status, ticket.created_at, ticket.updated_at,
                ticket.school_reply, ticket.replied_at,
                TRIM(CONCAT_WS(' ', student.first_name, student.middle_name, student.last_name)) AS student_full_name,
                COALESCE(student_class.class_name, student_division.class_name) AS class_name,
                student_division.division_name,
                COALESCE(NULLIF(BTRIM(student.father_phone), ''), NULLIF(BTRIM(student.mother_phone), '')) AS student_mobile
         FROM helpdesk_tickets AS ticket
         INNER JOIN student_forms AS student
           ON student.id = ticket.student_id
          AND student.school_id = :school_id
          AND student.school_id = ticket.school_id
         LEFT JOIN divisions AS student_division ON student_division.id = student.division_id
         LEFT JOIN classes AS student_class
           ON student_class.id = COALESCE(student_division.class_id, student.class_id)
         WHERE ticket.school_id = :school_id
         ORDER BY ticket.created_at DESC
         LIMIT :limit OFFSET :offset`,
        {
          replacements: { school_id: schoolId, limit, offset },
          type: QueryTypes.SELECT
        }
      ),
      sequelize.query(
        `SELECT COUNT(*)::int AS total
         FROM helpdesk_tickets AS ticket
         INNER JOIN student_forms AS student
           ON student.id = ticket.student_id
          AND student.school_id = :school_id
          AND student.school_id = ticket.school_id
         WHERE ticket.school_id = :school_id`,
        {
          replacements: { school_id: schoolId },
          type: QueryTypes.SELECT
        }
      )
    ]);

    const total = countResult[0].total;
    const baseUrl = process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`;
    const data = tickets.map(ticket => ({
      ...ticket,
      attachment: ticket.attachment ? `${baseUrl}${ticket.attachment}` : null
    }));

    return res.status(200).json({
      success: true,
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching student helpdesk tickets:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load student tickets.'
    });
  }
};

exports.closeHelpdeskTicket = async (req, res) => {
  try {
    const schoolId = Number(req.user?.school_id);
    const ticketId = Number(req.params.id);
    if (!Number.isSafeInteger(schoolId) || schoolId <= 0 ||
        !Number.isSafeInteger(ticketId) || ticketId <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid school or ticket ID.' });
    }

    const rawReply = req.body?.reply;
    if (rawReply !== undefined && rawReply !== null && typeof rawReply !== 'string') {
      return res.status(400).json({ success: false, message: 'The reply must be text.' });
    }
    const reply = typeof rawReply === 'string' ? rawReply.trim() : '';
    if (reply.length > REPLY_MAX) {
      return res.status(400).json({ success: false, message: `The reply is too long (at most ${REPLY_MAX} characters).` });
    }

    const updatedTickets = await sequelize.query(
      `UPDATE helpdesk_tickets AS ticket
       SET status = 'closed', updated_at = NOW(),
           school_reply = :reply,
           replied_at = CASE WHEN :reply IS NULL THEN NULL ELSE NOW() END
       WHERE ticket.id = :ticket_id
         AND ticket.school_id = :school_id
         AND COALESCE(ticket.status, 'open') <> 'closed'
         AND EXISTS (
           SELECT 1
           FROM student_forms AS student
           WHERE student.id = ticket.student_id
             AND student.school_id = :school_id
             AND student.school_id = ticket.school_id
         )
       RETURNING id, status, school_reply, replied_at`,
      {
        replacements: { ticket_id: ticketId, school_id: schoolId, reply: reply || null },
        type: QueryTypes.SELECT
      }
    );

    if (updatedTickets.length === 0) {
      // NEW-17: a ticket that is already closed keeps its reply (no second close over it)
      const [existing] = await sequelize.query(
        `SELECT ticket.id FROM helpdesk_tickets AS ticket
         JOIN student_forms AS student ON student.id = ticket.student_id AND student.school_id = :school_id
         WHERE ticket.id = :ticket_id AND ticket.school_id = :school_id`,
        { replacements: { ticket_id: ticketId, school_id: schoolId }, type: QueryTypes.SELECT }
      );
      if (existing) {
        return res.status(409).json({ success: false, message: 'This ticket is already closed.' });
      }
      return res.status(404).json({ success: false, message: 'Ticket not found for this school.' });
    }

    return res.status(200).json({ success: true, data: updatedTickets[0] });
  } catch (error) {
    console.error('Error closing student helpdesk ticket:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to close student ticket.'
    });
  }
};
