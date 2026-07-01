const express = require('express');
const router = express.Router();
const {
  requestExcuse,
  getExcusesForAdmin,
  updateExcuseStatus,
  getMyExcuses
} = require('../controllers/excuseController');
const { protect, admin } = require('../middleware/authMiddleware');

router.post('/request', protect, requestExcuse);
router.get('/admin', protect, admin, getExcusesForAdmin);
router.put('/:id/status', protect, admin, updateExcuseStatus);
router.get('/my/:enrollmentId', protect, getMyExcuses);

module.exports = router;
