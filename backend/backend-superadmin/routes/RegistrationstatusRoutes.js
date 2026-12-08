const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const { updateTrustStatus } = require('../controllers/RegistrationstatusController');
const { verifySuperAdmin } = require('../middleware/authMiddleware');

// Update registration status (approve/reject)
router.put('/trusts/:trustId/status', verifySuperAdmin, updateTrustStatus);

module.exports = router;
