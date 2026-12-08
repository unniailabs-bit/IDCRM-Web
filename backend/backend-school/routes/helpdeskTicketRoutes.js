const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const {
  getHelpdeskTickets,
  closeHelpdeskTicket
} = require('../controllers/helpdeskTicketController');
const { verifySchoolAdmin } = require('../middleware/authMiddleware');

router.get('/', verifySchoolAdmin, getHelpdeskTickets);
router.patch('/:id/close', verifySchoolAdmin, closeHelpdeskTicket);

module.exports = router;
