const express = require('express');
const router = express.Router();
const { getSupport, updateSupport } = require('../controllers/supportController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/', getSupport);
router.post('/', protect, admin, updateSupport);

module.exports = router;
