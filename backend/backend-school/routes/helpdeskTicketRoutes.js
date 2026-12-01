const express = require('express');
const router = express.Router();
const {
  getHelpdeskTickets,
  closeHelpdeskTicket
} = require('../controllers/helpdeskTicketController');
const { verifySchoolAdmin } = require('../middleware/authMiddleware');

router.get('/', verifySchoolAdmin, getHelpdeskTickets);
router.patch('/:id/close', verifySchoolAdmin, closeHelpdeskTicket);

module.exports = router;
