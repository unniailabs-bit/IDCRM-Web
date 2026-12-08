const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const appointmentController = require('../controllers/appointmentController');
const { verifySchoolAdmin } = require('../middleware/authMiddleware');

// QA-056: school-admin login required; each school sees and changes only its own appointments
router.use(verifySchoolAdmin);

// ---------------- Appointment Routes ----------------
// Add Appointment
router.post('/', appointmentController.addAppointment);
// Get Appointments for School
router.get('/:school_id', appointmentController.getAppointments);

// Update Appointment
router.patch('/:appointment_id', appointmentController.updateAppointment);

// Delete Appointment
router.delete('/:appointment_id', appointmentController.deleteAppointment);

module.exports = router;
