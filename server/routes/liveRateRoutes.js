const express = require('express');
const router = express.Router();
const { getLiveRate, saveLiveRate, getLiveRateLogs } = require('../controllers/liveRateController');
const { protect, admin } = require('../middleware/authMiddleware');

router.get('/', protect, getLiveRate);
router.post('/', protect, admin, saveLiveRate);
router.get('/history', protect, admin, getLiveRateLogs);

module.exports = router;
