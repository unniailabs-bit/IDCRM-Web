const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const { getSchoolPublicInfo } = require('../controllers/schoolInfoController');
const { publicApiLimiter } = require('../../middleware/rateLimiter');

// Get Public School Info (No Authentication Required)
router.get('/public/:id', publicApiLimiter, getSchoolPublicInfo);

module.exports = router;
