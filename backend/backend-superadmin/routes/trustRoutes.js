const express = require('express');
const router = express.Router();
const { numericIdParams } = require('../../utils/idParams');
numericIdParams(router); // QA-016: ids in the address must be numbers; anything else -> 400, not a database error (500)
const { createTrust, getAllTrusts, updateTrust } = require('../controllers/trustController');
const { verifySuperAdmin } = require('../middleware/authMiddleware');

// Create Trust
router.post('/create', verifySuperAdmin, createTrust);

// Get All Trusts
router.get('/all', verifySuperAdmin, getAllTrusts);

// Update Trust
router.patch('/:id', verifySuperAdmin, updateTrust);

module.exports = router;
