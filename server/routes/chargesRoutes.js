const express = require('express');
const router = express.Router();
const { getCharges, saveCharges } = require('../controllers/chargesController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/', protect, getCharges);
router.post('/', protect, admin, saveCharges);

module.exports = router;
