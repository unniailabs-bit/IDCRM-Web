const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const {
    createCalendarEvent,
    getCalendarEvents,
    updateCalendarEvent,
    deleteCalendarEvent,
    deleteCalendarEventsByRange,
    replaceRecurringHolidayDays
} = require('../controllers/schoolCalendarController');
const { verifySchoolAdmin } = require('../middleware/authMiddleware');

// Create Calendar Event (Single or Multiple)
router.post('/create', verifySchoolAdmin, createCalendarEvent);
router.post('/recurring-holidays', verifySchoolAdmin, replaceRecurringHolidayDays);

// Get Calendar Events (with optional filters: type, month, year, is_active)
router.get('/', verifySchoolAdmin, getCalendarEvents);

// Delete Calendar Events by Range [NEW]
router.delete('/delete-range', verifySchoolAdmin, deleteCalendarEventsByRange);

// Update Calendar Event
router.patch('/:id', verifySchoolAdmin, updateCalendarEvent);

// Delete Calendar Event
router.delete('/:id', verifySchoolAdmin, deleteCalendarEvent);

module.exports = router;
