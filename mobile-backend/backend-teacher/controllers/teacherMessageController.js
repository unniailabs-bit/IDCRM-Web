const sequelize = require("../../config/db");
const { QueryTypes } = require("sequelize");
const { sendPushToUsers } = require("../../utils/pushNotification");
const { publicChatMessage, discardUpload, attachmentLabel } = require("../../utils/chatFiles"); // NEW-37

// QA-060: a teacher may only act on students of their own school (from the token)
async function studentInTeacherSchool(student_id, teacher) {
    if (!/^\d+$/.test(String(student_id ?? "").trim())) return null;
    const [student] = await sequelize.query(
        `SELECT id, school_id, class_id, division_id, messaging_enabled FROM student_forms WHERE id = :student_id AND school_id = :school_id`,
        { replacements: { student_id: Number(student_id), school_id: Number(teacher.school_id) }, type: QueryTypes.SELECT }
    );
    return student || null;
}

/**
 * GET STUDENTS WITH MESSAGES
 * Returns a list of students who have messaged the teacher
 */
exports.getStudentsWithMessages = async (req, res) => {
    try {
        const teacher = req.teacher;

        if (!teacher || !teacher.id) {
            return res.status(res.errorStatus(401)).json({ success: false, message: "Unauthorized" });
        }

        const students = await sequelize.query(
            `
      SELECT 
        s.id,
        s.first_name || ' ' || s.last_name as name,
        s.roll_number,
        s.messaging_enabled,
        s.class_id,
        c.class_name,
        s.division_id,
        d.division_name,
        s.father_name,
        s.father_phone,
        (
           SELECT message 
           FROM teacher_student_messages 
           WHERE student_id = s.id AND teacher_id = :teacher_id 
           ORDER BY created_at DESC 
           LIMIT 1
        ) AS last_message,
        (
           SELECT sender_role 
           FROM teacher_student_messages 
           WHERE student_id = s.id AND teacher_id = :teacher_id 
           ORDER BY created_at DESC 
           LIMIT 1
        ) AS last_sender_role,
        (
           SELECT created_at 
           FROM teacher_student_messages 
           WHERE student_id = s.id AND teacher_id = :teacher_id 
           ORDER BY created_at DESC 
           LIMIT 1
        ) AS created_at,
        (
           SELECT COUNT(*)::int 
           FROM teacher_student_messages 
           WHERE student_id = s.id 
             AND teacher_id = :teacher_id 
             AND sender_role = 'student' 
             AND is_read = false
        ) AS unread_count
      FROM student_forms s
      LEFT JOIN classes c ON s.class_id = c.id
      LEFT JOIN divisions d ON s.division_id = d.id
      WHERE EXISTS (
          SELECT 1 FROM teacher_student_messages 
          WHERE student_id = s.id AND teacher_id = :teacher_id
      )
      ORDER BY unread_count DESC, created_at DESC
      `,

            {
                replacements: { teacher_id: teacher.id },
                type: QueryTypes.SELECT
            }
        );

        return res.json({
            success: true,
            count: students.length,
            students
        });

    } catch (error) {
        console.error("Get Students with Messages Error:", error);
        return res.status(res.errorStatus(500)).json({ success: false, message: "Unable to load student messages. Please try again." });
    }
};

/**
 * GET CHAT HISTORY (TEACHER)
 */
exports.getChatHistory = async (req, res) => {
    try {
        const teacher = req.teacher;
        const { student_id } = req.params;

        if (!teacher || !teacher.id) {
            return res.status(res.errorStatus(401)).json({ success: false, message: "Unauthorized" });
        }

        if (!(await studentInTeacherSchool(student_id, teacher))) {
            return res.status(res.errorStatus(404)).json({ success: false, message: "Student not found. They may have been removed." });
        }

        // Mark unread messages from this student as read
        await sequelize.query(
            `
      UPDATE teacher_student_messages 
      SET is_read = true 
      WHERE teacher_id = :teacher_id 
        AND student_id = :student_id 
        AND sender_role = 'student' 
        AND is_read = false
      `,
            {
                replacements: { teacher_id: teacher.id, student_id },
                type: QueryTypes.UPDATE
            }
        );

        const messages = await sequelize.query(
            `
      SELECT * FROM teacher_student_messages
      WHERE teacher_id = :teacher_id
        AND student_id = :student_id
      ORDER BY created_at ASC
      `,
            {
                replacements: { teacher_id: teacher.id, student_id },
                type: QueryTypes.SELECT
            }
        );

        return res.json({
            success: true,
            count: messages.length,
            messages: messages.map(publicChatMessage) // NEW-37: signed file links, never the stored path
        });

    } catch (error) {
        console.error("Get Chat History Error:", error);
        return res.status(res.errorStatus(500)).json({ success: false, message: "Unable to load chat history. Please try again." });
    }
};

/**
 * REPLY TO STUDENT
 */
exports.replyToStudent = async (req, res) => {
    try {
        const teacher = req.teacher;
        const { student_id } = req.body;
        const file = req.chatFile || null; // NEW-37: optional photo/PDF/Word/Excel (utils/chatFiles.js)
        const caption = typeof req.body.message === "string" ? req.body.message.trim() : "";
        // a file without a caption keeps a short text, so older app versions still show the message
        const message = caption || (file ? attachmentLabel(file.attachment_type, file.attachment_name) : "");

        if (!teacher || !teacher.id) {
            discardUpload(req);
            return res.status(res.errorStatus(401)).json({ success: false, message: "Unauthorized" });
        }

        if (!student_id || !message) {
            discardUpload(req);
            return res.status(res.errorStatus(400)).json({ success: false, message: "Please select a student and type a message." });
        }

        // Capture student details to keep message metadata consistent
        const student = await studentInTeacherSchool(student_id, teacher); // QA-060

        if (!student) {
            discardUpload(req);
            return res.status(res.errorStatus(404)).json({ success: false, message: "Student not found. They may have been removed." });
        }

        await sequelize.query(
            `
      INSERT INTO teacher_student_messages
      (
        school_id,
        student_id,
        teacher_id,
        class_id,
        division_id,
        message,
        sender_role,
        attachment_path,
        attachment_name,
        attachment_type,
        attachment_size,
        attachment_delete_at
      )
      VALUES
      (
        :school_id,
        :student_id,
        :teacher_id,
        :class_id,
        :division_id,
        :message,
        'teacher',
        :attachment_path,
        :attachment_name,
        :attachment_type,
        :attachment_size,
        :attachment_delete_at
      )
      `,
            {
                replacements: {
                    school_id: student.school_id,
                    student_id: student.id,
                    teacher_id: teacher.id,
                    class_id: student.class_id,
                    division_id: student.division_id,
                    message,
                    attachment_path: file ? file.attachment_path : null,
                    attachment_name: file ? file.attachment_name : null,
                    attachment_type: file ? file.attachment_type : null,
                    attachment_size: file ? file.attachment_size : null,
                    attachment_delete_at: file ? file.attachment_delete_at : null
                }
            }
        );

        // --- 🚀 Send Push Notification ---
        (async () => {
            try {
                await sendPushToUsers([student_id], 'student', {
                    title: `Message from Teacher 🧑‍🏫`,
                    body: message.length > 50 ? message.substring(0, 47) + "..." : message,
                    data: { type: "chat", teacher_id: String(teacher.id) }
                });
            } catch (pErr) {
                console.error("Push Notification Logic Error (Chat):", pErr);
            }
        })();
        // ---------------------------------
    
        return res.json({
            success: true,
            message: "Reply sent to student"
        });

    } catch (error) {
        discardUpload(req); // NEW-37: no orphan file when the message could not be saved
        console.error("Reply to Student Error:", error);
        return res.status(res.errorStatus(500)).json({ success: false, message: "Could not send message. Please try again." });
    }
};

/**
 * GET ALL SENT MESSAGES (TEACHER)
 * Shows every message the teacher has ever sent
 */
exports.getSentMessages = async (req, res) => {
    try {
        const teacher = req.teacher;
        if (!teacher || !teacher.id) {
            return res.status(res.errorStatus(401)).json({ success: false, message: "Unauthorized" });
        }

        const sentMessages = await sequelize.query(
            `
      SELECT m.*, s.first_name || ' ' || s.last_name as student_name
      FROM teacher_student_messages m
      JOIN student_forms s ON m.student_id = s.id
      WHERE m.teacher_id = :teacher_id AND m.sender_role = 'teacher'
      ORDER BY m.created_at DESC
      `,
            {
                replacements: { teacher_id: teacher.id },
                type: QueryTypes.SELECT
            }
        );

        return res.json({
            success: true,
            count: sentMessages.length,
            messages: sentMessages.map(publicChatMessage) // NEW-37
        });
    } catch (error) {
        console.error("Get Sent Messages Error:", error);
        return res.status(res.errorStatus(500)).json({ success: false, message: "Unable to load sent messages. Please try again." });
    }
};

/**
 * TOGGLE MESSAGING (TEACHER FOR STUDENT)
 */
exports.toggleMessaging = async (req, res) => {
    try {
        const teacher = req.teacher;
        const { student_id, enabled } = req.body;

        if (!teacher || !teacher.id) {
            return res.status(res.errorStatus(401)).json({ success: false, message: "Unauthorized" });
        }

        if (typeof enabled !== "boolean") {
            return res.status(res.errorStatus(400)).json({ success: false, message: "Invalid request to toggle messaging." });
        }

        if (!student_id) {
            return res.status(res.errorStatus(400)).json({ success: false, message: "Please select a student." });
        }

        if (!(await studentInTeacherSchool(student_id, teacher))) { // QA-060
            return res.status(res.errorStatus(404)).json({ success: false, message: "Student not found. They may have been removed." });
        }

        await sequelize.query(
            `UPDATE student_forms SET messaging_enabled = :enabled WHERE id = :student_id`,
            {
                replacements: { enabled, student_id },
                type: QueryTypes.UPDATE
            }
        );

        return res.json({
            success: true,
            message: `Messaging ${enabled ? "enabled" : "disabled"} successfully for student`,
            messaging_enabled: enabled
        });
    } catch (error) {
        console.error("Toggle Messaging Error:", error);
        return res.status(res.errorStatus(500)).json({ success: false, message: "Could not update messaging status. Please try again." });
    }
};

/**
 * GET MESSAGING STATUS (TEACHER FOR STUDENT)
 */
exports.getMessagingStatus = async (req, res) => {
    try {
        const teacher = req.teacher;
        const { student_id } = req.query;

        if (!teacher || !teacher.id) {
            return res.status(res.errorStatus(401)).json({ success: false, message: "Unauthorized" });
        }

        if (!student_id) {
            return res.status(res.errorStatus(400)).json({ success: false, message: "Please select a student." });
        }

        const result = await studentInTeacherSchool(student_id, teacher); // QA-060
        if (!result) {
            return res.status(res.errorStatus(404)).json({ success: false, message: "Student not found. They may have been removed." });
        }

        return res.json({
            success: true,
            messaging_enabled: result ? result.messaging_enabled : false
        });
    } catch (error) {
        console.error("Get Messaging Status Error:", error);
        return res.status(res.errorStatus(500)).json({ success: false, message: "Unable to check messaging status. Please try again." });
    }
};
