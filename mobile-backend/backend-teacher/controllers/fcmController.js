const sequelize = require("../../config/db");
const { QueryTypes } = require("sequelize");

/**
 * Register or update FCM token for a teacher
 */
exports.registerToken = async (req, res) => {
    try {
        const teacher = req.teacher;
        const { fcm_token, device_info } = req.body;

        if (!teacher || !teacher.id) {
            return res.status(res.errorStatus(401)).json({ success: false, message: "Unauthorized" });
        }

        if (!fcm_token) {
            return res.status(res.errorStatus(400)).json({ success: false, message: "Device token is missing. Please try again." });
        }

        // Use UPSERT logic for the fcm_tokens table
        await sequelize.query(
            `
            INSERT INTO fcm_tokens (user_id, user_type, fcm_token, device_info, updated_at)
            VALUES (:user_id, :user_type, :fcm_token, :device_info, NOW())
            ON CONFLICT (fcm_token) 
            DO UPDATE SET 
                user_id = EXCLUDED.user_id,
                user_type = EXCLUDED.user_type,
                device_info = COALESCE(EXCLUDED.device_info, fcm_tokens.device_info),
                updated_at = NOW()
            `,
            {
                replacements: {
                    user_id: teacher.id,
                    user_type: 'teacher',
                    fcm_token,
                    device_info: device_info || null
                }
            }
        );

        return res.json({
            success: true,
            message: "FCM Token registered successfully"
        });

    } catch (error) {
        console.error("Register FCM Token Error (Teacher):", error);
        return res.status(res.errorStatus(500)).json({ success: false, message: "Could not register device. Please try again." });
    }
};
